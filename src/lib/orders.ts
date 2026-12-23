import { randomUUID } from "node:crypto";
import { exec, insertMany, query, withTx, type RowDataPacket } from "./db";
import { fmtClock } from "./format";

// ---------- Error terkontrol (kode ini aman ditampilkan/dipetakan ke pesan ramah di UI) ----------
export type OrderErrorCode =
  | "QR_INVALID" | "ITEMS_INVALID" | "QTY_INVALID" | "ITEM_NOT_FOUND" | "ITEM_UNAVAILABLE"
  | "OPTION_INVALID" | "OPTION_REQUIRED" | "OPTION_TOO_MANY" | "NOT_FOUND" | "STATUS_INVALID" | "RATE_LIMITED" | "PAYMENT_INVALID";

export class OrderError extends Error {
  constructor(public code: OrderErrorCode, public detail?: string) {
    super(detail ? `${code}:${detail}` : code);
  }
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isUuid = (v: unknown): v is string => typeof v === "string" && UUID_RE.test(v);
const clean = (v: unknown, max: number) => {
  const s = typeof v === "string" ? v.trim().slice(0, max) : "";
  return s === "" ? null : s;
};

// ---------- Validasi QR ----------
export async function getTableByToken(slug: string, token: string) {
  const rows = await query<RowDataPacket>(
    `SELECT t.id, t.table_number, t.cafe_id, c.timezone
     FROM tables t JOIN cafes c ON c.id = t.cafe_id
     WHERE c.slug = ? AND c.is_active AND t.is_active AND t.qr_token = ?`,
    [slug, token],
  );
  const r = rows[0];
  return r ? { tableId: r.id as string, tableNumber: r.table_number as string, cafeId: r.cafe_id as string, timezone: r.timezone as string } : null;
}

// ---------- Kirim pesanan ----------
export type OrderItemInput = { menuItemId: string; quantity: number; optionIds?: string[]; note?: string };
export type CreateOrderInput = { slug: string; token: string; customerName?: string; note?: string; items: OrderItemInput[] };

// Harga TIDAK diterima dari klien: selalu dihitung ulang dari database.
export async function createOrder(input: CreateOrderInput) {
  const table = await getTableByToken(input.slug, input.token);
  if (!table) throw new OrderError("QR_INVALID");

  if (!Array.isArray(input.items) || input.items.length < 1 || input.items.length > 30) throw new OrderError("ITEMS_INVALID");

  // batas wajar: maks 5 pesanan per meja per menit (cegah spam/iseng dari QR yang tersebar)
  const recent = await query<RowDataPacket>(
    "SELECT COUNT(*)::int AS n FROM orders WHERE table_id = ? AND created_at > now() - interval '60 seconds'", [table.tableId]);
  if ((recent[0].n as number) >= 5) throw new OrderError("RATE_LIMITED");

  // 1) normalisasi + validasi bentuk input
  const norm = input.items.map((it) => {
    if (!it || !isUuid(it.menuItemId)) throw new OrderError("ITEM_NOT_FOUND");
    if (!Number.isInteger(it.quantity) || it.quantity < 1 || it.quantity > 50) throw new OrderError("QTY_INVALID");
    const optionIds = [...new Set(it.optionIds ?? [])];
    if (optionIds.length > 20 || !optionIds.every(isUuid)) throw new OrderError("OPTION_INVALID");
    return { menuItemId: it.menuItemId, quantity: it.quantity, optionIds, note: clean(it.note, 200) };
  });

  // 2) ambil data menu & opsi dari DB (sumber kebenaran harga)
  const menuIds = [...new Set(norm.map((i) => i.menuItemId))];
  const menus = await query<RowDataPacket>(
    "SELECT id, name, price, is_available FROM menu_items WHERE cafe_id = ? AND id = ANY(?::uuid[])", [table.cafeId, menuIds]);
  const menuById = new Map(menus.map((m) => [m.id as string, m]));

  const groups = await query<RowDataPacket>(
    "SELECT id, menu_item_id, name, is_required, max_select FROM option_groups WHERE menu_item_id = ANY(?::uuid[])", [menuIds]);
  const options = await query<RowDataPacket>(
    `SELECT o.id, o.name, o.extra_price, o.is_available, o.option_group_id, g.menu_item_id
     FROM options o JOIN option_groups g ON g.id = o.option_group_id WHERE g.menu_item_id = ANY(?::uuid[])`, [menuIds]);
  const optById = new Map(options.map((o) => [o.id as string, o]));

  // 3) hitung per item
  let subtotal = 0;
  const lines = norm.map((it) => {
    const menu = menuById.get(it.menuItemId);
    if (!menu) throw new OrderError("ITEM_NOT_FOUND");
    if (!menu.is_available) throw new OrderError("ITEM_UNAVAILABLE", menu.name);

    const chosen = it.optionIds.map((id) => {
      const o = optById.get(id);
      if (!o || o.menu_item_id !== it.menuItemId || !o.is_available) throw new OrderError("OPTION_INVALID");
      return o;
    });
    for (const g of groups.filter((g) => g.menu_item_id === it.menuItemId)) {
      const n = chosen.filter((o) => o.option_group_id === g.id).length;
      if (g.is_required && n === 0) throw new OrderError("OPTION_REQUIRED", g.name);
      if (n > g.max_select) throw new OrderError("OPTION_TOO_MANY", g.name);
    }
    const extra = chosen.reduce((s, o) => s + (o.extra_price as number), 0);
    const unitPrice = (menu.price as number) + extra;
    subtotal += unitPrice * it.quantity;
    return { id: randomUUID(), menuId: it.menuItemId, name: menu.name as string, unitPrice, quantity: it.quantity, note: it.note, chosen };
  });

  // 4) simpan semuanya dalam satu transaksi (gagal di tengah = tidak ada data sisa, nomor antrian tidak loncat)
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: table.timezone }).format(new Date()); // YYYY-MM-DD
  const orderId = randomUUID();

  const code = await withTx(async (tx) => {
    const [{ last_number: n }] = await tx.query<RowDataPacket>(
      `INSERT INTO order_counters (cafe_id, day, last_number) VALUES (?, ?, 1)
       ON CONFLICT (cafe_id, day) DO UPDATE SET last_number = order_counters.last_number + 1
       RETURNING last_number`, [table.cafeId, day]);
    const orderCode = "A-" + String(n).padStart(3, "0");

    await tx.exec(
      `INSERT INTO orders (id, cafe_id, table_id, order_code, customer_name, note, subtotal) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [orderId, table.cafeId, table.tableId, orderCode, clean(input.customerName, 60), clean(input.note, 500), subtotal]);
    await insertMany(tx, "order_items", ["id", "order_id", "menu_item_id", "item_name", "unit_price", "quantity", "item_note"],
      lines.map((l) => [l.id, orderId, l.menuId, l.name, l.unitPrice, l.quantity, l.note]));
    await insertMany(tx, "order_item_options", ["id", "order_item_id", "option_id", "option_name", "extra_price"],
      lines.flatMap((l) => l.chosen.map((o) => [randomUUID(), l.id, o.id, o.name, o.extra_price])));
    await tx.exec("INSERT INTO order_status_logs (id, order_id, status, changed_by) VALUES (?, ?, 'received', NULL)", [randomUUID(), orderId]);
    return orderCode;
  });

  return { orderId, code, subtotal };
}

// ---------- Status pesanan untuk pelanggan (id = UUID acak, tidak bisa ditebak) ----------
export async function getOrderStatus(orderId: string) {
  if (!isUuid(orderId)) return null;
  const rows = await query<RowDataPacket>(
    `SELECT o.order_code, o.status, o.subtotal, o.created_at, t.table_number
     FROM orders o JOIN tables t ON t.id = o.table_id WHERE o.id = ?`, [orderId]);
  const o = rows[0];
  if (!o) return null;
  const items = await query<RowDataPacket>(
    'SELECT item_name AS name, quantity, unit_price AS "unitPrice" FROM order_items WHERE order_id = ?', [orderId]);
  return {
    code: o.order_code as string, status: o.status as OrderStatus, tableNumber: o.table_number as string,
    subtotal: o.subtotal as number, createdAt: o.created_at as Date,
    items: items as unknown as { name: string; quantity: number; unitPrice: number }[],
  };
}

// ---------- Sisi staf: SEMUA fungsi di bawah wajib menerima cafeId dari SESI login, bukan dari input pengguna ----------
export type OrderStatus = "received" | "preparing" | "ready" | "completed" | "cancelled";
const FLOW: OrderStatus[] = ["received", "preparing", "ready", "completed"];

export async function listOrders(cafeId: string, statuses: OrderStatus[] = ["received", "preparing", "ready"]) {
  const orders = await query<RowDataPacket>(
    `SELECT o.id, o.order_code, o.status, o.customer_name, o.note, o.subtotal, o.payment_status, o.payment_method, o.created_at, t.table_number,
            (SELECT MAX(l.created_at) FROM order_status_logs l WHERE l.order_id = o.id AND l.status = o.status) AS status_at
     FROM orders o JOIN tables t ON t.id = o.table_id
     WHERE o.cafe_id = ? AND o.status = ANY(?::text[]) ORDER BY o.created_at ASC LIMIT 200`, [cafeId, statuses]);
  if (orders.length === 0) return [];
  const ids = orders.map((o) => o.id);
  const items = await query<RowDataPacket>(
    "SELECT id, order_id, item_name, unit_price, quantity, item_note FROM order_items WHERE order_id = ANY(?::uuid[])", [ids]);
  const opts = items.length
    ? await query<RowDataPacket>("SELECT order_item_id, option_name FROM order_item_options WHERE order_item_id = ANY(?::uuid[])", [items.map((i) => i.id)])
    : [];
  return orders.map((o) => ({
    id: o.id as string, code: o.order_code as string, status: o.status as OrderStatus, tableNumber: o.table_number as string,
    customerName: o.customer_name as string | null, note: o.note as string | null, subtotal: o.subtotal as number,
    paymentStatus: o.payment_status as "unpaid" | "paid", paymentMethod: o.payment_method as string | null,
    createdAt: o.created_at as Date, statusAt: (o.status_at ?? o.created_at) as Date,
    items: items.filter((i) => i.order_id === o.id).map((i) => ({
      name: i.item_name as string, quantity: i.quantity as number, unitPrice: i.unit_price as number, note: i.item_note as string | null,
      options: opts.filter((p) => p.order_item_id === i.id).map((p) => p.option_name as string),
    })),
  }));
}

export async function updateOrderStatus(p: { cafeId: string; orderId: string; status: OrderStatus; userId: string }) {
  if (!isUuid(p.orderId)) throw new OrderError("NOT_FOUND");
  return withTx(async (tx) => {
    const rows = await tx.query<RowDataPacket>("SELECT status FROM orders WHERE id = ? AND cafe_id = ? FOR UPDATE", [p.orderId, p.cafeId]);
    if (!rows[0]) throw new OrderError("NOT_FOUND"); // juga untuk pesanan milik kafe lain
    const current = rows[0].status as OrderStatus;
    const ok =
      current !== "completed" && current !== "cancelled" &&
      (p.status === "cancelled" || FLOW.indexOf(p.status) > FLOW.indexOf(current));
    if (!ok) throw new OrderError("STATUS_INVALID", `${current}->${p.status}`);
    await tx.exec(
      `UPDATE orders SET status = ?::text,
         ready_at = CASE WHEN ?::text = 'ready' THEN now() ELSE ready_at END,
         completed_at = CASE WHEN ?::text = 'completed' THEN now() ELSE completed_at END
       WHERE id = ? AND cafe_id = ?`, [p.status, p.status, p.status, p.orderId, p.cafeId]);
    await tx.exec("INSERT INTO order_status_logs (id, order_id, status, changed_by) VALUES (?, ?, ?, ?)", [randomUUID(), p.orderId, p.status, p.userId]);
  });
}

// ---------- Tiket status untuk pelanggan ----------
export type StatusTimes = { received: string | null; preparing: string | null; ready: string | null };
export type OrderProgress = { status: OrderStatus; paymentStatus: "unpaid" | "paid"; times: StatusTimes };
export type OrderSnapshot = OrderProgress & {
  id: string; code: string; cafeSlug: string; cafeName: string; cafeLogoUrl: string | null; tableNumber: string;
  customerName: string | null; subtotal: number;
  items: { name: string; quantity: number; unitPrice: number; options: string[]; note: string | null }[];
};

async function loadTimes(orderId: string, tz: string): Promise<StatusTimes> {
  const logs = await query<RowDataPacket>(
    "SELECT status, MIN(created_at) AS first_at FROM order_status_logs WHERE order_id = ? GROUP BY status", [orderId]);
  const t: StatusTimes = { received: null, preparing: null, ready: null };
  for (const l of logs) if (l.status === "received" || l.status === "preparing" || l.status === "ready") t[l.status as keyof StatusTimes] = fmtClock(l.first_at as Date, tz);
  return t;
}

// Ringan: dipakai polling tiap beberapa detik
export async function getOrderProgress(orderId: string): Promise<OrderProgress | null> {
  if (!isUuid(orderId)) return null;
  const rows = await query<RowDataPacket>(
    "SELECT o.status, o.payment_status, c.timezone FROM orders o JOIN cafes c ON c.id = o.cafe_id WHERE o.id = ?", [orderId]);
  const o = rows[0];
  if (!o) return null;
  return { status: o.status as OrderStatus, paymentStatus: o.payment_status, times: await loadTimes(orderId, o.timezone) };
}

export async function getOrderSnapshot(orderId: string): Promise<OrderSnapshot | null> {
  if (!isUuid(orderId)) return null;
  const rows = await query<RowDataPacket>(
    `SELECT o.id, o.order_code, o.status, o.payment_status, o.customer_name, o.subtotal,
            t.table_number, c.slug, c.name AS cafe_name, c.logo_url, c.timezone
     FROM orders o JOIN tables t ON t.id = o.table_id JOIN cafes c ON c.id = o.cafe_id WHERE o.id = ?`, [orderId]);
  const o = rows[0];
  if (!o) return null;
  const items = await query<RowDataPacket>(
    "SELECT id, item_name, unit_price, quantity, item_note FROM order_items WHERE order_id = ? ORDER BY item_name", [orderId]);
  const opts = items.length
    ? await query<RowDataPacket>("SELECT order_item_id, option_name FROM order_item_options WHERE order_item_id = ANY(?::uuid[])", [items.map((i) => i.id)])
    : [];
  return {
    id: o.id, code: o.order_code, cafeSlug: o.slug, cafeName: o.cafe_name, cafeLogoUrl: o.logo_url, tableNumber: o.table_number,
    customerName: o.customer_name, subtotal: o.subtotal, status: o.status, paymentStatus: o.payment_status,
    times: await loadTimes(orderId, o.timezone),
    items: items.map((i) => ({
      name: i.item_name, quantity: i.quantity, unitPrice: i.unit_price, note: i.item_note,
      options: opts.filter((p) => p.order_item_id === i.id).map((p) => p.option_name as string),
    })),
  };
}

// Kasir/barista menandai pesanan lunas. cafeId WAJIB dari sesi login.
export async function markOrderPaid(p: { cafeId: string; orderId: string; method: "cash" | "qris" }) {
  if (!isUuid(p.orderId)) throw new OrderError("NOT_FOUND");
  if (p.method !== "cash" && p.method !== "qris") throw new OrderError("PAYMENT_INVALID");
  const n = await exec(
    "UPDATE orders SET payment_status = 'paid', payment_method = ? WHERE id = ? AND cafe_id = ? AND status <> 'cancelled'",
    [p.method, p.orderId, p.cafeId]);
  if (n === 0) throw new OrderError("NOT_FOUND");
}

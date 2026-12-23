import "./_env";
// Uji otomatis logika pesanan terhadap database DEV. Jangan dijalankan di database produksi.
// npm run smoke
import { randomUUID } from "node:crypto";
import { exec, getPool, query } from "../src/lib/db";
import { getMenuBySlug } from "../src/lib/menu";
import { submitOrder } from "../src/app/[slug]/actions";
import bcrypt from "bcryptjs";
import { TableAdminError, addTables, deleteTable, listTables, regenerateToken, renameTable, setTableActive } from "../src/lib/admin-tables";
import { runTableAction, NOT_OWNER_TABLES } from "../src/lib/admin-tables-run";
import { runMenuAction, NOT_OWNER_MESSAGE } from "../src/lib/admin-menu-run";
import { MenuAdminError, deleteCategory, deleteItem, listAdminMenu, moveCategory, saveCategory, saveItem, setCategoryActive, setItemAvailability } from "../src/lib/admin-menu";
import { MAX_FAILED, authenticate, getUserFromToken, signSession, verifySessionToken } from "../src/lib/auth";
import { SignJWT } from "jose";
import { createOrder, getOrderProgress, markOrderPaid, getOrderSnapshot, getOrderStatus, getTableByToken, listOrders, updateOrderStatus, OrderError } from "../src/lib/orders";

let fail = 0;
const ok = (name: string, cond: boolean, extra = "") => { console.log(`${cond ? "PASS" : "FAIL"}  ${name}${extra ? "  " + extra : ""}`); if (!cond) fail++; };
const code = async (p: Promise<unknown>) => { try { await p; return "no-error"; } catch (e) { return e instanceof OrderError ? e.code : "OTHER:" + (e as Error).message; } };

async function main() {
  const pool = getPool();
  const menu = (await getMenuBySlug("kopi-senja"))!;
  const items = menu.categories.flatMap((c) => c.items);
  ok("menu: 4 kategori, 13 item", menu.categories.length === 4 && items.length === 13);
  ok("menu: slug tidak ada -> null", (await getMenuBySlug("tidak-ada")) === null);

  const [t] = await query<any>("SELECT t.qr_token, t.cafe_id FROM tables t WHERE t.table_number = '01' AND t.cafe_id = ?", [menu.cafe.id]);
  const token = t.qr_token as string;
  ok("QR valid -> meja 01", (await getTableByToken("kopi-senja", token))?.tableNumber === "01");
  ok("QR salah -> null", (await getTableByToken("kopi-senja", "ngawur")) === null);
  ok("QR kafe lain (slug salah) -> null", (await getTableByToken("kedai-b", token)) === null);

  const kopi = items.find((i) => i.name === "Kopi Susu Gula Aren")!;
  const cap = items.find((i) => i.name === "Cappuccino")!;
  const nasgor = items.find((i) => i.name === "Nasi Goreng Kampung")!;
  const g = (n: string) => kopi.optionGroups.find((x) => x.name === n)!;
  const gulaNormal = g("Pilihan Gula").options.find((o) => o.name === "Normal")!.id;
  const dingin = g("Pilihan Suhu").options.find((o) => o.name === "Dingin")!.id;
  const shot = g("Tambahan").options.find((o) => o.name === "Extra Shot")!.id;

  const o1 = await createOrder({ slug: "kopi-senja", token, customerName: "SMOKE Rani", items: [
    { menuItemId: kopi.id, quantity: 2, optionIds: [gulaNormal, dingin, shot] }, { menuItemId: nasgor.id, quantity: 1 }] });
  ok("pesan valid: subtotal = 2x(22000+5000) + 32000 = 86000", o1.subtotal === 86000, `got ${o1.subtotal}`);
  ok("kode antrian berformat A-nnn", /^A-\d{3}$/.test(o1.code), o1.code);

  const st = await getOrderStatus(o1.orderId);
  ok("status pesanan: received, meja 01, 2 baris item", st?.status === "received" && st.tableNumber === "01" && st.items.length === 2);
  ok("status: id bukan UUID -> null", (await getOrderStatus("1 OR 1=1")) === null);

  ok("opsi wajib kosong -> OPTION_REQUIRED", (await code(createOrder({ slug: "kopi-senja", token, items: [{ menuItemId: kopi.id, quantity: 1 }] }))) === "OPTION_REQUIRED");
  ok("menu habis -> ITEM_UNAVAILABLE", (await code(createOrder({ slug: "kopi-senja", token, items: [{ menuItemId: cap.id, quantity: 1, optionIds: [] }] }))) === "ITEM_UNAVAILABLE");
  ok("token salah -> QR_INVALID", (await code(createOrder({ slug: "kopi-senja", token: "x", items: [{ menuItemId: nasgor.id, quantity: 1 }] }))) === "QR_INVALID");
  ok("qty 0 -> QTY_INVALID", (await code(createOrder({ slug: "kopi-senja", token, items: [{ menuItemId: nasgor.id, quantity: 0 }] }))) === "QTY_INVALID");
  ok("qty 999 -> QTY_INVALID", (await code(createOrder({ slug: "kopi-senja", token, items: [{ menuItemId: nasgor.id, quantity: 999 }] }))) === "QTY_INVALID");
  ok("keranjang kosong -> ITEMS_INVALID", (await code(createOrder({ slug: "kopi-senja", token, items: [] }))) === "ITEMS_INVALID");
  ok("injeksi SQL di menuItemId ditolak", (await code(createOrder({ slug: "kopi-senja", token, items: [{ menuItemId: "' OR 1=1 --", quantity: 1 }] }))) === "ITEM_NOT_FOUND");
  ok("opsi milik menu lain -> OPTION_INVALID", (await code(createOrder({ slug: "kopi-senja", token, items: [{ menuItemId: nasgor.id, quantity: 1, optionIds: [shot] }] }))) === "OPTION_INVALID");
  ok("harga dari klien diabaikan", (await createOrder({ slug: "kopi-senja", token, customerName: "SMOKE harga", items: [{ menuItemId: nasgor.id, quantity: 1, price: 1 } as any] })).subtotal === 32000);

  // pesanan gagal tidak boleh meninggalkan sampah
  const before = (await query<any>("SELECT COUNT(*) n FROM orders"))[0].n;
  await code(createOrder({ slug: "kopi-senja", token, items: [{ menuItemId: nasgor.id, quantity: 1 }, { menuItemId: cap.id, quantity: 1, optionIds: [] }] }));
  ok("pesanan gagal tidak menyimpan apa pun", (await query<any>("SELECT COUNT(*) n FROM orders"))[0].n === before);

  // kafe B (uji isolasi tenant)
  const cafeB = randomUUID();
  await exec("INSERT INTO cafes (id, name, slug) VALUES (?, 'Kedai B', ?)", [cafeB, "kedai-b-" + cafeB.slice(0, 6)]);
  const catB = randomUUID(); const itemB = randomUUID();
  await exec("INSERT INTO categories (id, cafe_id, name) VALUES (?, ?, 'Kopi')", [catB, cafeB]);
  await exec("INSERT INTO menu_items (id, cafe_id, category_id, name, price) VALUES (?, ?, ?, 'Kopi B', 10000)", [itemB, cafeB, catB]);
  ok("menu kafe lain lewat QR kafe A -> ITEM_NOT_FOUND", (await code(createOrder({ slug: "kopi-senja", token, items: [{ menuItemId: itemB, quantity: 1 }] }))) === "ITEM_NOT_FOUND");

  const [u] = [{ id: randomUUID() }];
  await exec("INSERT INTO users (id, cafe_id, name, email, password_hash) VALUES (?, ?, 'Tester', ?, 'x')", [u.id, menu.cafe.id, `smoke-${u.id}@x.com`]);

  ok("staf kafe B tidak bisa ubah pesanan kafe A", (await code(updateOrderStatus({ cafeId: cafeB, orderId: o1.orderId, status: "preparing", userId: u.id }))) === "NOT_FOUND");
  ok("papan kafe B kosong", (await listOrders(cafeB)).length === 0);
  const board = await listOrders(menu.cafe.id);
  const mine = board.find((o) => o.id === o1.orderId)!;
  ok("papan kafe A memuat pesanan + opsi", !!mine && mine.items.some((i) => i.options.includes("Extra Shot")));

  await updateOrderStatus({ cafeId: menu.cafe.id, orderId: o1.orderId, status: "preparing", userId: u.id });
  await updateOrderStatus({ cafeId: menu.cafe.id, orderId: o1.orderId, status: "ready", userId: u.id });
  const [r] = await query<any>("SELECT status, ready_at, completed_at FROM orders WHERE id = ?", [o1.orderId]);
  ok("status ready + ready_at terisi", r.status === "ready" && r.ready_at && !r.completed_at);
  ok("mundur ke received ditolak", (await code(updateOrderStatus({ cafeId: menu.cafe.id, orderId: o1.orderId, status: "received", userId: u.id }))) === "STATUS_INVALID");
  await updateOrderStatus({ cafeId: menu.cafe.id, orderId: o1.orderId, status: "completed", userId: u.id });
  ok("setelah completed tidak bisa diubah", (await code(updateOrderStatus({ cafeId: menu.cafe.id, orderId: o1.orderId, status: "cancelled", userId: u.id }))) === "STATUS_INVALID");
  const [lg] = await query<any>("SELECT COUNT(*) n FROM order_status_logs WHERE order_id = ?", [o1.orderId]);
  ok("riwayat status: 4 catatan", lg.n === 4, `got ${lg.n}`);

  // tiket status (snapshot & progress)
  const snapT = (await getOrderSnapshot(o1.orderId))!;
  ok("snapshot: kode, meja, kafe, total", snapT.code === o1.code && snapT.tableNumber === "01" && snapT.cafeSlug === "kopi-senja" && snapT.subtotal === 86000);
  ok("snapshot: item kopi memuat 3 opsi (Normal, Dingin, Extra Shot)", snapT.items.find((i) => i.name === "Kopi Susu Gula Aren")?.options.length === 3);
  ok("snapshot: jam diterima/diracik/siap berformat HH.mm", [snapT.times.received, snapT.times.preparing, snapT.times.ready].every((t) => /^\d{2}\.\d{2}$/.test(t ?? "")), JSON.stringify(snapT.times));
  ok("snapshot: status completed", snapT.status === "completed");
  ok("progress: sama dengan snapshot", (await getOrderProgress(o1.orderId))?.status === "completed");
  ok("snapshot/progress: UUID tak dikenal -> null", (await getOrderSnapshot(randomUUID())) === null && (await getOrderProgress(randomUUID())) === null);
  ok("snapshot/progress: bukan UUID -> null", (await getOrderSnapshot("1 OR 1=1")) === null && (await getOrderProgress("../x")) === null);

  // 15 pesanan bersamaan di 5 meja berbeda (batas 5/menit per meja) -> semua kode unik
  const toks = (await query<any>("SELECT qr_token FROM tables WHERE cafe_id = ? AND table_number IN ('02','03','04','05','06')", [menu.cafe.id])).map((r) => r.qr_token as string);
  const many = await Promise.all(Array.from({ length: 15 }, (_, i) => createOrder({ slug: "kopi-senja", token: toks[i % 5], customerName: "SMOKE par" + i, items: [{ menuItemId: nasgor.id, quantity: 1 }] })));
  ok("15 pesanan paralel -> 15 kode unik", new Set(many.map((m) => m.code)).size === 15);

  // pembatasan: meja 07 maks 5 pesanan per menit
  const tok7 = (await query<any>("SELECT qr_token FROM tables WHERE cafe_id = ? AND table_number = '07'", [menu.cafe.id]))[0].qr_token as string;
  for (let i = 0; i < 5; i++) await createOrder({ slug: "kopi-senja", token: tok7, customerName: "SMOKE rl" + i, items: [{ menuItemId: nasgor.id, quantity: 1 }] });
  ok("pesanan ke-6 dalam semenit -> RATE_LIMITED", (await code(createOrder({ slug: "kopi-senja", token: tok7, customerName: "SMOKE rl6", items: [{ menuItemId: nasgor.id, quantity: 1 }] }))) === "RATE_LIMITED");

  // Server Action (lapisan yang dipanggil browser)
  const tok8 = (await query<any>("SELECT qr_token FROM tables WHERE cafe_id = ? AND table_number = '08'", [menu.cafe.id]))[0].qr_token as string;
  const a1 = await submitOrder({ slug: "kopi-senja", token: tok8, customerName: "SMOKE aksi", lines: [{ itemId: kopi.id, qty: 1, optionIds: [gulaNormal, dingin], note: "" }] });
  ok("submitOrder sukses: Rp 22.000", a1.ok && a1.subtotal === 22000, JSON.stringify(a1));
  const a2 = await submitOrder({ slug: "kopi-senja", token: tok8, customerName: "SMOKE aksi", lines: [{ itemId: cap.id, qty: 1, optionIds: [], note: "" }] });
  ok("submitOrder menu habis: pesan ramah, tanpa kode teknis", !a2.ok && /Cappuccino sedang habis/.test(a2.message) && !/ITEM_/.test(a2.message), JSON.stringify(a2));
  const a3 = await submitOrder({ slug: "kopi-senja", token: tok8, lines: "bukan array" } as any);
  ok("submitOrder input sampah: ditolak rapi", !a3.ok);
  const a4 = await submitOrder({ slug: "kopi-senja", token: "ngawur", customerName: "", lines: [{ itemId: nasgor.id, qty: 1, optionIds: [], note: "" }] });
  ok("submitOrder token salah: pesan QR tidak valid", !a4.ok && /QR meja tidak valid/.test(a4.message), JSON.stringify(a4));

  // ===== autentikasi & sesi =====
  const email = `smoke-${randomUUID().slice(0, 8)}@x.com`;
  const authId = randomUUID();
  await exec("INSERT INTO users (id, cafe_id, name, email, password_hash, role) VALUES (?, ?, 'Smoke Auth', ?, ?, 'staff')",
    [authId, menu.cafe.id, email, await bcrypt.hash("PasswordBenar1", 10)]);
  const a0 = await authenticate(email, "PasswordBenar1");
  ok("login benar -> ok + cafeId dari DB", a0.ok && a0.user.cafeId === menu.cafe.id);
  ok("login huruf besar email tetap ok", (await authenticate(email.toUpperCase(), "PasswordBenar1")).ok);
  const bad = await authenticate(email, "salah");
  const unk = await authenticate("tidak-ada@x.com", "salah");
  ok("password salah & email tak dikenal: hasil identik (invalid)", !bad.ok && !unk.ok && bad.reason === "invalid" && unk.reason === "invalid");
  ok("input kosong / terlalu panjang -> invalid", !(await authenticate("", "x")).ok && !(await authenticate(email, "x".repeat(300))).ok);
  for (let i = 0; i < MAX_FAILED - 1; i++) await authenticate(email, "salah");
  const [lk] = await query<any>("SELECT locked_until > now() AS locked FROM users WHERE id = ?", [authId]);
  ok(`kegagalan ke-${MAX_FAILED} menetapkan locked_until di masa depan`, lk.locked === true);
  const locked = await authenticate(email, "PasswordBenar1");
  ok("setelah 5 gagal akun terkunci walau password benar", !locked.ok && locked.reason === "locked", JSON.stringify(locked));
  await exec("UPDATE users SET locked_until = now() - interval '1 minute' WHERE id = ?", [authId]);
  ok("kunci kedaluwarsa -> bisa login lagi & hitungan di-reset", (await authenticate(email, "PasswordBenar1")).ok && (await query<any>("SELECT failed_logins f FROM users WHERE id = ?", [authId]))[0].f === 0);

  const tok = await signSession(authId);
  ok("token sesi valid -> userId", (await verifySessionToken(tok)) === authId);
  ok("token dirusak -> null", (await verifySessionToken(tok.slice(0, -3) + "abc")) === null && (await verifySessionToken("sampah")) === null && (await verifySessionToken(undefined)) === null);
  const forged = await new SignJWT({}).setProtectedHeader({ alg: "HS256" }).setSubject(authId).setExpirationTime("1h").sign(new TextEncoder().encode("x".repeat(40)));
  ok("token ditandatangani kunci lain -> ditolak", (await verifySessionToken(forged)) === null);
  const expired = await new SignJWT({}).setProtectedHeader({ alg: "HS256" }).setSubject(authId).setIssuedAt(Math.floor(Date.now() / 1000) - 7200).setExpirationTime(Math.floor(Date.now() / 1000) - 3600).sign(new TextEncoder().encode(process.env.AUTH_SECRET!));
  ok("token kedaluwarsa -> ditolak", (await verifySessionToken(expired)) === null);
  const none = (await new SignJWT({}).setProtectedHeader({ alg: "none" } as any).setSubject(authId).sign(new TextEncoder().encode(process.env.AUTH_SECRET!)).catch(() => "gagal-dibuat")) as string;
  ok("token alg=none tidak diterima", (await verifySessionToken(none)) === null);
  await exec("DELETE FROM users WHERE id = ?", [authId]);
  ok("akun dihapus -> token lama tidak berlaku lagi", (await getUserFromToken(tok)) === null);

  // ===== pembayaran & papan =====
  const payOrderRes = await createOrder({ slug: "kopi-senja", token: tok8, customerName: "SMOKE bayar", items: [{ menuItemId: nasgor.id, quantity: 1 }] }).catch(() => null);
  const payId = payOrderRes?.orderId ?? (await query<any>("SELECT id FROM orders WHERE customer_name = 'SMOKE aksi' LIMIT 1"))[0].id;
  ok("kafe lain tak bisa menandai lunas", (await code(markOrderPaid({ cafeId: cafeB, orderId: payId, method: "cash" }))) === "NOT_FOUND");
  ok("metode tak dikenal ditolak", (await code(markOrderPaid({ cafeId: menu.cafe.id, orderId: payId, method: "bitcoin" as any }))) === "PAYMENT_INVALID");
  await markOrderPaid({ cafeId: menu.cafe.id, orderId: payId, method: "qris" });
  const row = (await listOrders(menu.cafe.id)).find((o) => o.id === payId)!;
  ok("lunas via QRIS tercatat di papan, statusAt terisi", row.paymentStatus === "paid" && row.paymentMethod === "qris" && row.statusAt instanceof Date);

  // ===== kelola menu (admin) =====
  const mcode = async (p: Promise<unknown>) => { try { await p; return "no-error"; } catch (e) { return e instanceof MenuAdminError ? e.code + (e.field ? ":" + e.field : "") : "OTHER:" + (e as Error).message; } };
  const adm = await listAdminMenu(menu.cafe.id);
  ok("admin: 4 kategori & 13 menu, jumlah per kategori benar", adm.categories.length === 4 && adm.items.length === 13 && adm.categories[0].itemCount === 4);
  const catKopi = adm.categories[0].id;
  const base = { categoryId: catKopi, name: "SMOKE Menu", price: 15000, isAvailable: true };
  ok("simpan: nama kosong ditolak", (await mcode(saveItem(menu.cafe.id, { ...base, name: "   " }))) === "INVALID:name");
  ok("simpan: harga '12.500' ditolak", (await mcode(saveItem(menu.cafe.id, { ...base, price: "12.500" }))) === "INVALID:price");
  ok("simpan: harga negatif/huruf ditolak", (await mcode(saveItem(menu.cafe.id, { ...base, price: -1 }))) === "INVALID:price" && (await mcode(saveItem(menu.cafe.id, { ...base, price: "abc" }))) === "INVALID:price");
  ok("simpan: link foto javascript: ditolak", (await mcode(saveItem(menu.cafe.id, { ...base, imageUrl: "javascript:alert(1)" }))) === "INVALID:imageUrl");
  ok("simpan: kategori kafe lain ditolak", (await mcode(saveItem(menu.cafe.id, { ...base, categoryId: catB }))) === "INVALID:categoryId");
  ok("simpan: kategori asal-asalan ditolak", (await mcode(saveItem(menu.cafe.id, { ...base, categoryId: "' OR 1=1" }))) === "INVALID:categoryId");
  const newId = await saveItem(menu.cafe.id, { ...base, description: "  enak  ", imageUrl: "https://contoh.com/a.jpg", badge: "Baru" });
  const created = (await listAdminMenu(menu.cafe.id)).items.find((i) => i.id === newId)!;
  ok("simpan baru: data tersimpan & dirapikan", created.name === "SMOKE Menu" && created.description === "enak" && created.imageUrl === "https://contoh.com/a.jpg" && created.badge === "Baru" && created.price === 15000);
  await saveItem(menu.cafe.id, { ...base, id: newId, name: "SMOKE Menu 2", price: 17000, isAvailable: false });
  const updated = (await listAdminMenu(menu.cafe.id)).items.find((i) => i.id === newId)!;
  ok("ubah: nama, harga, habis terubah", updated.name === "SMOKE Menu 2" && updated.price === 17000 && !updated.isAvailable);
  ok("ubah: menu kafe lain -> NOT_FOUND", (await mcode(saveItem(cafeB, { ...base, id: newId, categoryId: catB }))) === "NOT_FOUND");
  ok("toggle: kafe lain tidak bisa", (await mcode(setItemAvailability(cafeB, newId, true))) === "NOT_FOUND");
  await setItemAvailability(menu.cafe.id, newId, true);
  ok("toggle Tersedia terlihat di menu publik", (await getMenuBySlug("kopi-senja"))!.categories.flatMap((c) => c.items).find((i) => i.id === newId)?.isAvailable === true);
  ok("hapus: kafe lain tidak bisa", (await mcode(deleteItem(cafeB, newId))) === "NOT_FOUND");
  await deleteItem(menu.cafe.id, newId);
  ok("hapus menu yang belum pernah dipesan: berhasil", !(await listAdminMenu(menu.cafe.id)).items.some((i) => i.id === newId));
  ok("hapus menu yang pernah dipesan -> HAS_ORDERS", (await mcode(deleteItem(menu.cafe.id, nasgor.id))) === "HAS_ORDERS");

  const catNew = await saveCategory(menu.cafe.id, { name: "  SMOKE Kat  " });
  ok("kategori baru ditambahkan di urutan terakhir", (await listAdminMenu(menu.cafe.id)).categories.at(-1)?.id === catNew);
  ok("kategori duplikat -> DUPLICATE", (await mcode(saveCategory(menu.cafe.id, { name: "SMOKE Kat" }))) === "DUPLICATE:name");
  ok("kategori nama kosong -> INVALID", (await mcode(saveCategory(menu.cafe.id, { name: " " }))) === "INVALID:name");
  ok("kategori kafe lain tak bisa diganti nama", (await mcode(saveCategory(cafeB, { id: catNew, name: "hack" }))) === "NOT_FOUND");
  await saveCategory(menu.cafe.id, { id: catNew, name: "SMOKE Kat 2" });
  await moveCategory(menu.cafe.id, catNew, "up");
  const ord = (await listAdminMenu(menu.cafe.id)).categories.map((c) => c.id);
  ok("pindah ke atas: sebelum terakhir", ord.indexOf(catNew) === ord.length - 2);
  await moveCategory(menu.cafe.id, ord[0], "up");
  ok("pindah di ujung atas: tidak error", (await listAdminMenu(menu.cafe.id)).categories[0].id === ord[0]);
  await setCategoryActive(menu.cafe.id, adm.categories[3].id, false);
  ok("kategori nonaktif hilang dari menu publik", (await getMenuBySlug("kopi-senja"))!.categories.length === 4);
  await setCategoryActive(menu.cafe.id, adm.categories[3].id, true);
  ok("kategori diaktifkan lagi muncul kembali", (await getMenuBySlug("kopi-senja"))!.categories.length === 5);
  ok("hapus kategori berisi menu -> CATEGORY_IN_USE", (await mcode(deleteCategory(menu.cafe.id, catKopi))) === "CATEGORY_IN_USE");
  await deleteCategory(menu.cafe.id, catNew);
  ok("hapus kategori kosong: berhasil", !(await listAdminMenu(menu.cafe.id)).categories.some((c) => c.id === catNew));

  // ===== peran: staf vs pemilik pada aksi menu =====
  const asUser = (role: "owner" | "staff", cafeId = menu.cafe.id) => ({ id: randomUUID(), cafeId, name: "T", email: "t@x.com", role } as const);
  const staff = asUser("staff"), owner = asUser("owner");
  const priceBefore = (await listAdminMenu(menu.cafe.id)).items.find((i) => i.id === nasgor.id)!.price;
  const r1 = await runMenuAction(staff, true, (u) => saveItem(u.cafeId, { id: nasgor.id, categoryId: catKopi, name: "DIRETAS", price: 1, isAvailable: true }));
  ok("staf TIDAK bisa mengubah menu (ditolak sebelum menyentuh DB)", !r1.ok && r1.message === NOT_OWNER_MESSAGE && (await listAdminMenu(menu.cafe.id)).items.find((i) => i.id === nasgor.id)!.price === priceBefore);
  const r2 = await runMenuAction(staff, true, (u) => deleteCategory(u.cafeId, catKopi));
  ok("staf TIDAK bisa menghapus kategori", !r2.ok && r2.message === NOT_OWNER_MESSAGE);
  const r3 = await runMenuAction(staff, false, (u) => setItemAvailability(u.cafeId, nasgor.id, false));
  ok("staf BISA menandai Habis & hasil memuat data terbaru", r3.ok && r3.data.items.find((i) => i.id === nasgor.id)!.isAvailable === false);
  await setItemAvailability(menu.cafe.id, nasgor.id, true);
  const r4 = await runMenuAction(owner, true, (u) => saveItem(u.cafeId, { id: nasgor.id, categoryId: catKopi, name: "Nasi Goreng Kampung", price: 32000, isAvailable: true }));
  ok("pemilik bisa mengubah menu", r4.ok);
  await saveItem(menu.cafe.id, { id: nasgor.id, categoryId: adm.categories[2].id, name: "Nasi Goreng Kampung", description: "Telur mata sapi, ayam suwir, kerupuk, acar.", price: 32000, badge: "Best Seller", isAvailable: true });
  const r5 = await runMenuAction(asUser("owner", cafeB), true, (u) => saveItem(u.cafeId, { id: nasgor.id, categoryId: catB, name: "DIRETAS", price: 1, isAvailable: true }));
  ok("pemilik kafe LAIN tidak bisa menyentuh menu kafe ini", !r5.ok && (await listAdminMenu(menu.cafe.id)).items.find((i) => i.id === nasgor.id)!.name === "Nasi Goreng Kampung");
  const r6 = await runMenuAction(owner, true, async () => { throw new Error("rahasia internal: password=abc"); });
  ok("error tak terduga: pesan umum, tanpa membocorkan detail", !r6.ok && r6.message === "Terjadi masalah. Coba lagi." && !JSON.stringify(r6).includes("rahasia"));

  // ===== meja & QR (admin) =====
  const tcode = async (p: Promise<unknown>) => { try { await p; return "no-error"; } catch (e) { return e instanceof TableAdminError ? e.code : "OTHER:" + (e as Error).message; } };
  const t0 = await listTables(menu.cafe.id);
  ok("daftar meja: 10 meja, token 32 hex, jumlah pesanan terhitung", t0.length === 10 && t0.every((t) => /^[0-9a-f]{32}$/.test(t.qrToken)) && t0.find((t) => t.tableNumber === "01")!.orderCount > 0);
  ok("urutan meja natural (01..10)", t0.map((t) => t.tableNumber).join(",") === "01,02,03,04,05,06,07,08,09,10");
  ok("tambah: nomor kosong / aneh ditolak", (await tcode(addTables(menu.cafe.id, [""]))) === "INVALID" && (await tcode(addTables(menu.cafe.id, ["<b>x"]))) === "INVALID" && (await tcode(addTables(menu.cafe.id, ["12345678901"]))) === "INVALID");
  ok("tambah: meja yang sudah ada -> DUPLICATE (tanpa menyimpan sebagian)", (await tcode(addTables(menu.cafe.id, ["SMK1", "01"]))) === "DUPLICATE" && (await listTables(menu.cafe.id)).length === 10);
  ok("tambah: kembar di input (beda huruf besar) -> DUPLICATE", (await tcode(addTables(menu.cafe.id, ["SMK1", "smk1"]))) === "DUPLICATE");
  ok("tambah: lebih dari 50 -> TOO_MANY", (await tcode(addTables(menu.cafe.id, Array.from({ length: 51 }, (_, i) => `S${i}`)))) === "TOO_MANY");
  await addTables(menu.cafe.id, ["SMK1", "SMK2"]);
  const t1 = await listTables(menu.cafe.id);
  const smk1 = t1.find((t) => t.tableNumber === "SMK1")!, smk2 = t1.find((t) => t.tableNumber === "SMK2")!;
  ok("tambah 2 meja: token unik & aktif", t1.length === 12 && smk1.qrToken !== smk2.qrToken && smk1.isActive && smk1.orderCount === 0);
  ok("QR meja baru langsung berfungsi untuk memesan", (await getTableByToken("kopi-senja", smk1.qrToken))?.tableNumber === "SMK1");
  ok("rename ke nomor yang sudah ada -> DUPLICATE", (await tcode(renameTable(menu.cafe.id, smk1.id, "01"))) === "DUPLICATE");
  await renameTable(menu.cafe.id, smk1.id, "SMK-A");
  ok("rename berhasil, token tetap sama", (await listTables(menu.cafe.id)).find((t) => t.id === smk1.id)!.tableNumber === "SMK-A" && (await getTableByToken("kopi-senja", smk1.qrToken)) !== null);
  ok("meja kafe lain tak bisa diubah/dihapus/diganti token", (await tcode(renameTable(cafeB, smk1.id, "X"))) === "NOT_FOUND" && (await tcode(setTableActive(cafeB, smk1.id, false))) === "NOT_FOUND" && (await tcode(regenerateToken(cafeB, smk1.id))) === "NOT_FOUND" && (await tcode(deleteTable(cafeB, smk1.id))) === "NOT_FOUND");
  await setTableActive(menu.cafe.id, smk1.id, false);
  ok("meja nonaktif: QR tidak bisa dipakai memesan", (await getTableByToken("kopi-senja", smk1.qrToken)) === null && (await code(createOrder({ slug: "kopi-senja", token: smk1.qrToken, items: [{ menuItemId: nasgor.id, quantity: 1 }] }))) === "QR_INVALID");
  await setTableActive(menu.cafe.id, smk1.id, true);
  const oldTok = smk1.qrToken; await regenerateToken(menu.cafe.id, smk1.id);
  const newTok = (await listTables(menu.cafe.id)).find((t) => t.id === smk1.id)!.qrToken;
  ok("ganti token: stiker lama mati, baru hidup", newTok !== oldTok && (await getTableByToken("kopi-senja", oldTok)) === null && (await getTableByToken("kopi-senja", newTok)) !== null);
  ok("hapus meja yang punya riwayat pesanan -> HAS_ORDERS", (await tcode(deleteTable(menu.cafe.id, t0[0].id))) === "HAS_ORDERS");
  await deleteTable(menu.cafe.id, smk1.id); await deleteTable(menu.cafe.id, smk2.id);
  ok("hapus meja tanpa pesanan berhasil", (await listTables(menu.cafe.id)).length === 10);
  const tStaff = await runTableAction(staff, async (u) => addTables(u.cafeId, ["HACK"]));
  ok("staf TIDAK bisa mengelola meja (ditolak sebelum DB)", !tStaff.ok && tStaff.message === NOT_OWNER_TABLES && (await listTables(menu.cafe.id)).length === 10);
  const tOwner = await runTableAction(owner, async (u) => addTables(u.cafeId, ["SMK9"]));
  ok("pemilik bisa; hasil memuat daftar terbaru", tOwner.ok && tOwner.data.length === 11);
  await deleteTable(menu.cafe.id, (await listTables(menu.cafe.id)).find((t) => t.tableNumber === "SMK9")!.id);

  // bersih-bersih
  await exec("DELETE FROM orders WHERE customer_name LIKE 'SMOKE%'");
  await exec("DELETE FROM tables WHERE table_number LIKE 'SMK%' OR table_number = 'HACK'");
  await exec("DELETE FROM menu_items WHERE name LIKE 'SMOKE%'");
  await exec("DELETE FROM categories WHERE name LIKE 'SMOKE%'");
  await exec("DELETE FROM menu_items WHERE cafe_id = ?", [cafeB]); // category_id RESTRICT: hapus menu dulu
  await exec("DELETE FROM cafes WHERE id = ?", [cafeB]);
  await exec("DELETE FROM users WHERE id = ?", [u.id]);
  await pool.end();
  console.log(fail === 0 ? "\nSEMUA LULUS" : `\n${fail} GAGAL`);
  process.exit(fail === 0 ? 0 : 1);
}
main().catch((e) => { console.error(e); process.exit(1); });

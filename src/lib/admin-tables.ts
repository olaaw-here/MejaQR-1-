import { randomBytes, randomUUID } from "node:crypto";
import { exec, isUniqueViolation, query, withTx, type RowDataPacket } from "./db";
import { isUuid } from "./menu-validate";

export type TableAdminCode = "INVALID" | "NOT_FOUND" | "DUPLICATE" | "HAS_ORDERS" | "TOO_MANY";
export class TableAdminError extends Error {
  constructor(public code: TableAdminCode, message?: string) { super(message ?? code); }
}
export type AdminTable = { id: string; tableNumber: string; qrToken: string; isActive: boolean; orderCount: number };

export const MAX_BATCH = 50;
const LABEL_RE = /^[A-Za-z0-9][A-Za-z0-9 -]{0,9}$/;

export function cleanLabel(raw: unknown): string {
  const s = typeof raw === "string" ? raw.trim().replace(/\s+/g, " ") : "";
  if (!LABEL_RE.test(s)) throw new TableAdminError("INVALID", "Nomor meja 1-10 karakter: huruf, angka, spasi, atau tanda minus.");
  return s;
}

// Token QR: 128-bit acak (hex 32 karakter), tidak bisa ditebak
export const newToken = () => randomBytes(16).toString("hex");

// SEMUA fungsi menerima cafeId dari SESI login, bukan dari input pengguna.
export async function listTables(cafeId: string): Promise<AdminTable[]> {
  const rows = await query<RowDataPacket>(
    `SELECT t.id, t.table_number, t.qr_token, t.is_active, COUNT(o.id)::int AS order_count
     FROM tables t LEFT JOIN orders o ON o.table_id = t.id
     WHERE t.cafe_id = ? GROUP BY t.id ORDER BY LENGTH(t.table_number), t.table_number`, [cafeId]);
  return rows.map((r) => ({ id: r.id, tableNumber: r.table_number, qrToken: r.qr_token, isActive: !!r.is_active, orderCount: Number(r.order_count) }));
}

async function owns(cafeId: string, id: string) {
  if (!isUuid(id)) return false;
  return (await query<RowDataPacket>("SELECT id FROM tables WHERE id = ? AND cafe_id = ?", [id, cafeId])).length > 0;
}

export async function addTables(cafeId: string, labelsRaw: string[]) {
  if (!Array.isArray(labelsRaw) || labelsRaw.length === 0) throw new TableAdminError("INVALID", "Isi nomor meja.");
  if (labelsRaw.length > MAX_BATCH) throw new TableAdminError("TOO_MANY", `Maksimal ${MAX_BATCH} meja sekali tambah.`);
  const labels = labelsRaw.map(cleanLabel);
  const seen = new Set<string>();
  for (const l of labels) { const k = l.toLowerCase(); if (seen.has(k)) throw new TableAdminError("DUPLICATE", `Nomor meja ${l} terisi dua kali.`); seen.add(k); }
  const existing = new Set((await query<RowDataPacket>("SELECT table_number FROM tables WHERE cafe_id = ?", [cafeId])).map((r) => String(r.table_number).toLowerCase()));
  const dup = labels.filter((l) => existing.has(l.toLowerCase()));
  if (dup.length) throw new TableAdminError("DUPLICATE", `Meja ${dup.slice(0, 3).join(", ")}${dup.length > 3 ? ", ..." : ""} sudah ada.`);
  try {
    await withTx(async (tx) => {
      for (const l of labels) await tx.exec("INSERT INTO tables (id, cafe_id, table_number, qr_token) VALUES (?, ?, ?, ?)", [randomUUID(), cafeId, l, newToken()]);
    });
  } catch (e) {
    // dua permintaan bersamaan menambah nomor yang sama: batas UNIQUE di database menolak yang kedua
    if (isUniqueViolation(e)) throw new TableAdminError("DUPLICATE", "Ada nomor meja yang sudah terpakai. Muat ulang halaman lalu coba lagi.");
    throw e;
  }
}

export async function renameTable(cafeId: string, id: string, labelRaw: string) {
  const label = cleanLabel(labelRaw);
  if (!(await owns(cafeId, id))) throw new TableAdminError("NOT_FOUND");
  const clash = await query<RowDataPacket>("SELECT id FROM tables WHERE cafe_id = ? AND table_number = ? AND id <> ?", [cafeId, label, id]);
  if (clash.length) throw new TableAdminError("DUPLICATE", `Meja ${label} sudah ada.`);
  await exec("UPDATE tables SET table_number = ? WHERE id = ? AND cafe_id = ?", [label, id, cafeId]);
}

// Meja nonaktif: QR-nya tidak bisa dipakai memesan (getTableByToken menolak)
export async function setTableActive(cafeId: string, id: string, active: boolean) {
  if (!(await owns(cafeId, id))) throw new TableAdminError("NOT_FOUND");
  await exec("UPDATE tables SET is_active = ? WHERE id = ? AND cafe_id = ?", [active, id, cafeId]);
}

// Ganti token: stiker lama langsung mati (berguna bila QR bocor/disalahgunakan)
export async function regenerateToken(cafeId: string, id: string) {
  if (!(await owns(cafeId, id))) throw new TableAdminError("NOT_FOUND");
  await exec("UPDATE tables SET qr_token = ? WHERE id = ? AND cafe_id = ?", [newToken(), id, cafeId]);
}

export async function deleteTable(cafeId: string, id: string) {
  if (!(await owns(cafeId, id))) throw new TableAdminError("NOT_FOUND");
  const used = await query<RowDataPacket>("SELECT 1 FROM orders WHERE table_id = ? LIMIT 1", [id]);
  if (used.length) throw new TableAdminError("HAS_ORDERS");
  await exec("DELETE FROM tables WHERE id = ? AND cafe_id = ?", [id, cafeId]);
}

import * as repo from "./admin-tables";
import { TableAdminError, type AdminTable } from "./admin-tables";
import type { StaffUser } from "./auth";

export type TableResult = { ok: true; data: AdminTable[] } | { ok: false; message: string };
export const NOT_OWNER_TABLES = "Hanya pemilik yang dapat mengelola meja dan QR.";

export function tableFailure(e: unknown): TableResult {
  if (e instanceof TableAdminError) {
    switch (e.code) {
      case "INVALID": case "DUPLICATE": case "TOO_MANY": return { ok: false, message: e.message };
      case "NOT_FOUND": return { ok: false, message: "Meja tidak ditemukan. Muat ulang halaman." };
      case "HAS_ORDERS": return { ok: false, message: "Meja ini sudah punya riwayat pesanan, jadi tidak bisa dihapus. Nonaktifkan saja." };
    }
  }
  console.error("admin meja gagal:", e);
  return { ok: false, message: "Terjadi masalah. Coba lagi." };
}

// Seluruh pengelolaan meja khusus pemilik. cafeId selalu dari sesi.
export async function runTableAction(user: StaffUser, fn: (u: StaffUser) => Promise<unknown>): Promise<TableResult> {
  if (user.role !== "owner") return { ok: false, message: NOT_OWNER_TABLES };
  try { await fn(user); return { ok: true, data: await repo.listTables(user.cafeId) }; }
  catch (e) { return tableFailure(e); }
}

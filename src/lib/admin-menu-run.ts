import * as repo from "./admin-menu";
import { MenuAdminError, type AdminMenuData } from "./admin-menu";
import type { StaffUser } from "./auth";

export type MenuResult =
  | { ok: true; data: AdminMenuData }
  | { ok: false; message: string; field?: string };

export const NOT_OWNER_MESSAGE = "Hanya pemilik yang dapat mengubah daftar menu dan kategori.";

export function menuFailure(e: unknown): MenuResult {
  if (e instanceof MenuAdminError) {
    switch (e.code) {
      case "INVALID":
      case "DUPLICATE": return { ok: false, message: e.message, field: e.field };
      case "NOT_FOUND": return { ok: false, message: "Data tidak ditemukan. Muat ulang halaman." };
      case "HAS_ORDERS": return { ok: false, message: "Menu ini sudah pernah dipesan, jadi tidak bisa dihapus. Tandai Habis saja." };
      case "CATEGORY_IN_USE": return { ok: false, message: "Kategori masih berisi menu. Pindahkan atau hapus menunya dulu." };
    }
  }
  console.error("admin menu gagal:", e);
  return { ok: false, message: "Terjadi masalah. Coba lagi." };
}

// Inti semua aksi admin menu: `user` HARUS hasil requireStaff() (dari sesi). Aksi khusus pemilik ditolak untuk staf
// SEBELUM menyentuh database; cafeId selalu dari user, tidak pernah dari input browser.
export async function runMenuAction(user: StaffUser, ownerOnly: boolean, fn: (u: StaffUser) => Promise<unknown>): Promise<MenuResult> {
  if (ownerOnly && user.role !== "owner") return { ok: false, message: NOT_OWNER_MESSAGE };
  try {
    await fn(user);
    return { ok: true, data: await repo.listAdminMenu(user.cafeId) };
  } catch (e) { return menuFailure(e); }
}

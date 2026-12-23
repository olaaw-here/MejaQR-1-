"use server";

import * as repo from "@/lib/admin-menu";
import { runMenuAction, type MenuResult } from "@/lib/admin-menu-run";
import type { ItemInput } from "@/lib/menu-validate";
import { requireStaff } from "@/lib/session";

export type { MenuResult };

// Setiap aksi: cek sesi lalu serahkan ke runMenuAction (cek peran pemilik + cafeId dari sesi).
export async function fetchMenu(): Promise<MenuResult> { return runMenuAction(await requireStaff(), false, async () => {}); }

// Staf boleh menandai Habis/Tersedia (kebutuhan harian barista); sisanya khusus pemilik.
export async function toggleItem(id: string, available: boolean): Promise<MenuResult> {
  return runMenuAction(await requireStaff(), false, (u) => repo.setItemAvailability(u.cafeId, String(id), !!available));
}
export async function saveItem(input: ItemInput): Promise<MenuResult> {
  return runMenuAction(await requireStaff(), true, (u) => repo.saveItem(u.cafeId, input));
}
export async function removeItem(id: string): Promise<MenuResult> {
  return runMenuAction(await requireStaff(), true, (u) => repo.deleteItem(u.cafeId, String(id)));
}
export async function saveCategory(input: { id?: string; name: string }): Promise<MenuResult> {
  return runMenuAction(await requireStaff(), true, (u) => repo.saveCategory(u.cafeId, input));
}
export async function toggleCategory(id: string, active: boolean): Promise<MenuResult> {
  return runMenuAction(await requireStaff(), true, (u) => repo.setCategoryActive(u.cafeId, String(id), !!active));
}
export async function moveCategory(id: string, dir: "up" | "down"): Promise<MenuResult> {
  if (dir !== "up" && dir !== "down") return { ok: false, message: "Permintaan tidak valid." };
  return runMenuAction(await requireStaff(), true, (u) => repo.moveCategory(u.cafeId, String(id), dir));
}
export async function removeCategory(id: string): Promise<MenuResult> {
  return runMenuAction(await requireStaff(), true, (u) => repo.deleteCategory(u.cafeId, String(id)));
}

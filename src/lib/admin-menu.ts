import { randomUUID } from "node:crypto";
import { exec, isUniqueViolation, query, withTx, type RowDataPacket } from "./db";
import { isUuid, validateCategoryName, validateItem, type ItemInput } from "./menu-validate";

export type MenuAdminCode = "INVALID" | "NOT_FOUND" | "DUPLICATE" | "CATEGORY_IN_USE" | "HAS_ORDERS";
export class MenuAdminError extends Error {
  constructor(public code: MenuAdminCode, public field?: string, message?: string) { super(message ?? code); }
}

export type AdminCategory = { id: string; name: string; isActive: boolean; sortOrder: number; itemCount: number };
export type AdminItem = {
  id: string; categoryId: string; name: string; description: string | null; price: number;
  imageUrl: string | null; badge: string | null; isAvailable: boolean;
};
export type AdminMenuData = { categories: AdminCategory[]; items: AdminItem[] };

// SEMUA fungsi di sini wajib menerima cafeId dari SESI login, bukan dari input pengguna.

export async function listAdminMenu(cafeId: string): Promise<AdminMenuData> {
  const [cats, items] = await Promise.all([
    query<RowDataPacket>(
      `SELECT c.id, c.name, c.is_active, c.sort_order, COUNT(m.id)::int AS item_count
       FROM categories c LEFT JOIN menu_items m ON m.category_id = c.id
       WHERE c.cafe_id = ? GROUP BY c.id ORDER BY c.sort_order, c.name`, [cafeId]),
    query<RowDataPacket>(
      `SELECT m.id, m.category_id, m.name, m.description, m.price, m.image_url, m.badge, m.is_available
       FROM menu_items m JOIN categories c ON c.id = m.category_id
       WHERE m.cafe_id = ? ORDER BY c.sort_order, m.sort_order, m.name`, [cafeId]),
  ]);
  return {
    categories: cats.map((c) => ({ id: c.id, name: c.name, isActive: !!c.is_active, sortOrder: c.sort_order, itemCount: Number(c.item_count) })),
    items: items.map((i) => ({
      id: i.id, categoryId: i.category_id, name: i.name, description: i.description, price: i.price,
      imageUrl: i.image_url, badge: i.badge, isAvailable: !!i.is_available,
    })),
  };
}

async function categoryBelongs(cafeId: string, categoryId: string) {
  const r = await query<RowDataPacket>("SELECT id FROM categories WHERE id = ? AND cafe_id = ?", [categoryId, cafeId]);
  return r.length > 0;
}
async function itemExists(cafeId: string, id: string) {
  if (!isUuid(id)) return false;
  const r = await query<RowDataPacket>("SELECT id FROM menu_items WHERE id = ? AND cafe_id = ?", [id, cafeId]);
  return r.length > 0;
}

export async function saveItem(cafeId: string, input: ItemInput): Promise<string> {
  const v = validateItem(input);
  if (!v.ok) throw new MenuAdminError("INVALID", v.field, v.message);
  const { value } = v;
  if (!(await categoryBelongs(cafeId, value.categoryId))) throw new MenuAdminError("INVALID", "categoryId", "Kategori tidak ditemukan.");

  if (input.id) {
    if (!(await itemExists(cafeId, input.id))) throw new MenuAdminError("NOT_FOUND");
    await exec(
      `UPDATE menu_items SET category_id = ?, name = ?, description = ?, price = ?, image_url = ?, badge = ?, is_available = ?, updated_at = now()
       WHERE id = ? AND cafe_id = ?`,
      [value.categoryId, value.name, value.description, value.price, value.imageUrl, value.badge, value.isAvailable, input.id, cafeId]);
    return input.id;
  }
  const [max] = await query<RowDataPacket>("SELECT COALESCE(MAX(sort_order), 0) AS m FROM menu_items WHERE cafe_id = ? AND category_id = ?", [cafeId, value.categoryId]);
  const id = randomUUID();
  await exec(
    `INSERT INTO menu_items (id, cafe_id, category_id, name, description, price, image_url, badge, is_available, sort_order)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, cafeId, value.categoryId, value.name, value.description, value.price, value.imageUrl, value.badge, value.isAvailable, Number(max.m) + 1]);
  return id;
}

export async function setItemAvailability(cafeId: string, id: string, available: boolean) {
  if (!(await itemExists(cafeId, id))) throw new MenuAdminError("NOT_FOUND");
  await exec("UPDATE menu_items SET is_available = ?, updated_at = now() WHERE id = ? AND cafe_id = ?", [available, id, cafeId]);
}

// Menu yang pernah dipesan tidak boleh dihapus (riwayat pesanan merujuk ke menu itu): sarankan "Habis".
export async function deleteItem(cafeId: string, id: string) {
  if (!(await itemExists(cafeId, id))) throw new MenuAdminError("NOT_FOUND");
  const used = await query<RowDataPacket>("SELECT 1 FROM order_items WHERE menu_item_id = ? LIMIT 1", [id]);
  if (used.length > 0) throw new MenuAdminError("HAS_ORDERS");
  await exec("DELETE FROM menu_items WHERE id = ? AND cafe_id = ?", [id, cafeId]);
}

// ---------- Kategori ----------
export async function saveCategory(cafeId: string, input: { id?: string; name: string }): Promise<string> {
  const v = validateCategoryName(input?.name);
  if (!v.ok) throw new MenuAdminError("INVALID", v.field, v.message);
  try {
    if (input.id) {
      if (!isUuid(input.id) || !(await categoryBelongs(cafeId, input.id))) throw new MenuAdminError("NOT_FOUND");
      await exec("UPDATE categories SET name = ? WHERE id = ? AND cafe_id = ?", [v.name, input.id, cafeId]);
      return input.id;
    }
    const [max] = await query<RowDataPacket>("SELECT COALESCE(MAX(sort_order), 0) AS m FROM categories WHERE cafe_id = ?", [cafeId]);
    const id = randomUUID();
    await exec("INSERT INTO categories (id, cafe_id, name, sort_order) VALUES (?, ?, ?, ?)", [id, cafeId, v.name, Number(max.m) + 1]);
    return id;
  } catch (e) {
    if (isUniqueViolation(e)) throw new MenuAdminError("DUPLICATE", "name", "Nama kategori itu sudah ada.");
    throw e;
  }
}

export async function setCategoryActive(cafeId: string, id: string, active: boolean) {
  if (!isUuid(id) || !(await categoryBelongs(cafeId, id))) throw new MenuAdminError("NOT_FOUND");
  await exec("UPDATE categories SET is_active = ? WHERE id = ? AND cafe_id = ?", [active, id, cafeId]);
}

export async function moveCategory(cafeId: string, id: string, dir: "up" | "down") {
  if (!isUuid(id)) throw new MenuAdminError("NOT_FOUND");
  await withTx(async (tx) => {
    const rows = await tx.query<RowDataPacket>("SELECT id FROM categories WHERE cafe_id = ? ORDER BY sort_order, name FOR UPDATE", [cafeId]);
    const ids = rows.map((r) => r.id as string);
    const i = ids.indexOf(id);
    if (i === -1) throw new MenuAdminError("NOT_FOUND");
    const j = dir === "up" ? i - 1 : i + 1;
    if (j < 0 || j >= ids.length) return; // sudah di ujung
    [ids[i], ids[j]] = [ids[j], ids[i]];
    for (let k = 0; k < ids.length; k++) await tx.exec("UPDATE categories SET sort_order = ? WHERE id = ? AND cafe_id = ?", [k + 1, ids[k], cafeId]);
  });
}

export async function deleteCategory(cafeId: string, id: string) {
  if (!isUuid(id) || !(await categoryBelongs(cafeId, id))) throw new MenuAdminError("NOT_FOUND");
  const used = await query<RowDataPacket>("SELECT 1 FROM menu_items WHERE category_id = ? LIMIT 1", [id]);
  if (used.length > 0) throw new MenuAdminError("CATEGORY_IN_USE");
  await exec("DELETE FROM categories WHERE id = ? AND cafe_id = ?", [id, cafeId]);
}


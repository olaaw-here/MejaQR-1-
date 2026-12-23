import { query, type RowDataPacket } from "./db";

export type MenuOption = { id: string; name: string; extraPrice: number };
export type MenuOptionGroup = { id: string; name: string; isRequired: boolean; maxSelect: number; options: MenuOption[] };
export type MenuItem = {
  id: string; name: string; description: string | null; price: number;
  imageUrl: string | null; badge: string | null; isAvailable: boolean; optionGroups: MenuOptionGroup[];
};
export type MenuCategory = { id: string; name: string; items: MenuItem[] };
export type CafeMenu = {
  cafe: { id: string; name: string; slug: string; logoUrl: string | null; primaryColor: string };
  categories: MenuCategory[];
};

// Publik: hanya kafe aktif & kategori aktif. Menu habis tetap tampil (ditandai is_available = false).
export async function getMenuBySlug(slug: string): Promise<CafeMenu | null> {
  const cafes = await query<RowDataPacket>(
    "SELECT id, name, slug, logo_url, primary_color FROM cafes WHERE slug = ? AND is_active", [slug]);
  const cafe = cafes[0];
  if (!cafe) return null;

  const [cats, items, groups, opts] = await Promise.all([
    query<RowDataPacket>("SELECT id, name FROM categories WHERE cafe_id = ? AND is_active ORDER BY sort_order, name", [cafe.id]),
    query<RowDataPacket>(
      `SELECT id, category_id, name, description, price, image_url, badge, is_available
       FROM menu_items WHERE cafe_id = ? ORDER BY sort_order, name`, [cafe.id]),
    query<RowDataPacket>(
      `SELECT g.id, g.menu_item_id, g.name, g.is_required, g.max_select
       FROM option_groups g JOIN menu_items m ON m.id = g.menu_item_id
       WHERE m.cafe_id = ? ORDER BY g.sort_order`, [cafe.id]),
    query<RowDataPacket>(
      `SELECT o.id, o.option_group_id, o.name, o.extra_price
       FROM options o JOIN option_groups g ON g.id = o.option_group_id
       JOIN menu_items m ON m.id = g.menu_item_id
       WHERE m.cafe_id = ? AND o.is_available ORDER BY o.sort_order`, [cafe.id]),
  ]);

  const optsByGroup = new Map<string, MenuOption[]>();
  for (const o of opts) {
    const list = optsByGroup.get(o.option_group_id) ?? [];
    list.push({ id: o.id, name: o.name, extraPrice: o.extra_price });
    optsByGroup.set(o.option_group_id, list);
  }
  const groupsByItem = new Map<string, MenuOptionGroup[]>();
  for (const g of groups) {
    const list = groupsByItem.get(g.menu_item_id) ?? [];
    list.push({ id: g.id, name: g.name, isRequired: !!g.is_required, maxSelect: g.max_select, options: optsByGroup.get(g.id) ?? [] });
    groupsByItem.set(g.menu_item_id, list);
  }
  const itemsByCat = new Map<string, MenuItem[]>();
  for (const i of items) {
    const list = itemsByCat.get(i.category_id) ?? [];
    list.push({
      id: i.id, name: i.name, description: i.description, price: i.price, imageUrl: i.image_url,
      badge: i.badge, isAvailable: !!i.is_available, optionGroups: groupsByItem.get(i.id) ?? [],
    });
    itemsByCat.set(i.category_id, list);
  }

  return {
    cafe: { id: cafe.id, name: cafe.name, slug: cafe.slug, logoUrl: cafe.logo_url, primaryColor: cafe.primary_color },
    categories: cats.map((c) => ({ id: c.id, name: c.name, items: itemsByCat.get(c.id) ?? [] })),
  };
}

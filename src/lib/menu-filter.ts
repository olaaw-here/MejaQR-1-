import type { MenuCategory } from "./menu";

const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").trim();

// Filter kategori + pencarian (nama & deskripsi, tidak peka huruf besar/kecil).
// Kategori yang hasilnya kosong disembunyikan.
export function filterMenu(categories: MenuCategory[], categoryId: string | "all", query: string): MenuCategory[] {
  const q = norm(query);
  return categories
    .filter((c) => categoryId === "all" || c.id === categoryId)
    .map((c) => ({
      ...c,
      items: q ? c.items.filter((i) => norm(i.name).includes(q) || norm(i.description ?? "").includes(q)) : c.items,
    }))
    .filter((c) => c.items.length > 0);
}

// Validasi input pengelolaan menu. Tanpa dependensi database: dipakai server (wajib) dan browser (umpan balik cepat).
export type ItemInput = {
  id?: string; categoryId: string; name: string; description?: string; price: number | string;
  imageUrl?: string; badge?: string; isAvailable: boolean;
};
export type ItemValue = {
  categoryId: string; name: string; description: string | null; price: number;
  imageUrl: string | null; badge: string | null; isAvailable: boolean;
};
export type Invalid = { ok: false; field: string; message: string };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: unknown): v is string => typeof v === "string" && UUID_RE.test(v);

export const LIMITS = { name: 120, description: 500, badge: 30, image: 500, category: 60, maxPrice: 10_000_000 } as const;

export function validateItem(raw: ItemInput): { ok: true; value: ItemValue } | Invalid {
  if (!raw || typeof raw !== "object") return { ok: false, field: "form", message: "Data tidak valid." };
  const name = typeof raw.name === "string" ? raw.name.trim() : "";
  if (name.length < 1) return { ok: false, field: "name", message: "Nama menu wajib diisi." };
  if (name.length > LIMITS.name) return { ok: false, field: "name", message: `Nama maksimal ${LIMITS.name} karakter.` };

  if (!isUuid(raw.categoryId)) return { ok: false, field: "categoryId", message: "Pilih kategori." };

  const priceNum = typeof raw.price === "number" ? raw.price : /^\d{1,9}$/.test(String(raw.price).trim()) ? Number(String(raw.price).trim()) : NaN;
  if (!Number.isInteger(priceNum) || priceNum < 0) return { ok: false, field: "price", message: "Harga harus berupa angka bulat, tanpa titik atau koma." };
  if (priceNum > LIMITS.maxPrice) return { ok: false, field: "price", message: "Harga terlalu besar." };

  const description = (typeof raw.description === "string" ? raw.description.trim() : "") || null;
  if (description && description.length > LIMITS.description) return { ok: false, field: "description", message: `Deskripsi maksimal ${LIMITS.description} karakter.` };

  const badge = (typeof raw.badge === "string" ? raw.badge.trim() : "") || null;
  if (badge && badge.length > LIMITS.badge) return { ok: false, field: "badge", message: `Label maksimal ${LIMITS.badge} karakter.` };

  let imageUrl: string | null = (typeof raw.imageUrl === "string" ? raw.imageUrl.trim() : "") || null;
  if (imageUrl) {
    let u: URL | null = null;
    try { u = new URL(imageUrl); } catch { /* tidak valid */ }
    if (!u || (u.protocol !== "https:" && u.protocol !== "http:") || imageUrl.length > LIMITS.image) {
      return { ok: false, field: "imageUrl", message: "Link foto harus diawali http:// atau https:// (maks. 500 karakter)." };
    }
    imageUrl = u.toString();
  }

  return { ok: true, value: { categoryId: raw.categoryId, name, description, price: priceNum, imageUrl, badge, isAvailable: !!raw.isAvailable } };
}

export function validateCategoryName(raw: unknown): { ok: true; name: string } | Invalid {
  const name = typeof raw === "string" ? raw.trim() : "";
  if (!name) return { ok: false, field: "name", message: "Nama kategori wajib diisi." };
  if (name.length > LIMITS.category) return { ok: false, field: "name", message: `Nama kategori maksimal ${LIMITS.category} karakter.` };
  return { ok: true, name };
}

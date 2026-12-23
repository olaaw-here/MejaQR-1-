// Pesanan terakhir yang disimpan di perangkat (dipakai untuk pintasan "Lihat status" di halaman menu)
export type RecentOrder = { id: string; code: string; at: number };
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const RECENT_WINDOW_MS = 3 * 60 * 60 * 1000; // 3 jam

export function pickRecentOrder(raw: string | null | undefined, now: number): RecentOrder | null {
  if (!raw) return null;
  try {
    const list = JSON.parse(raw);
    if (!Array.isArray(list)) return null;
    for (const o of list) {
      if (o && typeof o.id === "string" && UUID_RE.test(o.id) && typeof o.code === "string" && /^[A-Z]-\d{3,}$/.test(o.code)
          && typeof o.at === "number" && now - o.at < RECENT_WINDOW_MS && o.at <= now + 60_000) {
        return { id: o.id, code: o.code, at: o.at };
      }
    }
  } catch { /* data rusak: abaikan */ }
  return null;
}

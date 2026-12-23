import type { OrderStatus } from "./orders";

// Bentuk data papan barista yang aman dikirim ke browser (tanpa Date, hanya angka/teks)
export type BoardItem = { name: string; quantity: number; unitPrice: number; note: string | null; options: string[] };
export type BoardOrder = {
  id: string; code: string; status: OrderStatus; tableNumber: string; customerName: string | null; note: string | null;
  subtotal: number; paymentStatus: "unpaid" | "paid"; paymentMethod: string | null;
  createdAt: number; statusAt: number; items: BoardItem[];
};

type RawOrder = {
  id: string; code: string; status: OrderStatus; tableNumber: string; customerName: string | null; note: string | null;
  subtotal: number; paymentStatus: "unpaid" | "paid"; paymentMethod: string | null; createdAt: Date; statusAt: Date; items: BoardItem[];
};

export function serializeBoard(orders: RawOrder[]): BoardOrder[] {
  return orders.map((o) => ({ ...o, createdAt: o.createdAt.getTime(), statusAt: o.statusAt.getTime() }));
}

// Ambang "terlambat" (menit) per tahap
export const LATE_MIN = { received: 5, preparing: 10, ready: 10 } as const;

export const minutesSince = (ms: number, now: number) => Math.max(0, Math.floor((now - ms) / 60_000));

// Pesanan baru menunggu: dihitung dari dibuat; diracik/siap: dihitung dari saat masuk tahap itu
export function waitMinutes(o: BoardOrder, now: number) {
  return minutesSince(o.status === "received" ? o.createdAt : o.statusAt, now);
}

export function isLate(o: BoardOrder, now: number): boolean {
  if (o.status !== "received" && o.status !== "preparing" && o.status !== "ready") return false;
  return waitMinutes(o, now) >= LATE_MIN[o.status];
}

export function agoLabel(min: number) { return min < 1 ? "Baru saja" : `${min} mnt lalu`; }

export function groupByStatus(orders: BoardOrder[]) {
  return {
    received: orders.filter((o) => o.status === "received"),
    preparing: orders.filter((o) => o.status === "preparing"),
    ready: orders.filter((o) => o.status === "ready"),
  };
}

// Pesanan 'received' yang belum pernah terlihat sebelumnya -> memicu bunyi notifikasi
export function newReceivedIds(seen: Set<string>, orders: BoardOrder[]): string[] {
  return orders.filter((o) => o.status === "received" && !seen.has(o.id)).map((o) => o.id);
}

// Data awal papan + jam server saat pembuatan (dipakai agar "x mnt lalu" benar sejak render pertama)
export function boardSnapshot(orders: RawOrder[]) {
  return { orders: serializeBoard(orders), now: Date.now() };
}

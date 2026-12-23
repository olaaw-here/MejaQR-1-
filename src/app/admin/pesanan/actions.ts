"use server";

import { listOrders, markOrderPaid, OrderError, updateOrderStatus, type OrderStatus } from "@/lib/orders";
import { serializeBoard, type BoardOrder } from "@/lib/board";
import { requireStaff } from "@/lib/session";

export type BoardResult = { ok: true; orders: BoardOrder[]; now: number; notice?: string } | { ok: false; message: string };

// Setiap aksi memeriksa sesi dan memakai cafeId DARI SESI, bukan dari input browser.
async function board(cafeId: string, notice?: string): Promise<BoardResult> {
  return { ok: true, orders: serializeBoard(await listOrders(cafeId)), now: Date.now(), notice };
}

export async function fetchBoard(): Promise<BoardResult> {
  const user = await requireStaff();
  try { return await board(user.cafeId); }
  catch (e) { console.error("fetchBoard gagal:", e); return { ok: false, message: "Gagal memuat pesanan. Mencoba lagi…" }; }
}

const ALLOWED: OrderStatus[] = ["preparing", "ready", "completed", "cancelled"];

export async function advanceOrder(orderId: string, status: OrderStatus): Promise<BoardResult> {
  const user = await requireStaff();
  try {
    if (typeof orderId !== "string" || !ALLOWED.includes(status)) return { ok: false, message: "Permintaan tidak valid." };
    await updateOrderStatus({ cafeId: user.cafeId, orderId, status, userId: user.id });
    return await board(user.cafeId);
  } catch (e) {
    if (e instanceof OrderError && (e.code === "STATUS_INVALID" || e.code === "NOT_FOUND")) {
      // mis. sudah diubah di perangkat lain: tampilkan data terbaru
      try { return await board(user.cafeId, "Status pesanan sudah berubah. Data diperbarui."); } catch { /* jatuh ke pesan umum */ }
    } else {
      console.error("advanceOrder gagal:", e);
    }
    return { ok: false, message: "Gagal mengubah status. Coba lagi." };
  }
}

export async function payOrder(orderId: string, method: "cash" | "qris"): Promise<BoardResult> {
  const user = await requireStaff();
  try {
    if (typeof orderId !== "string") return { ok: false, message: "Permintaan tidak valid." };
    await markOrderPaid({ cafeId: user.cafeId, orderId, method });
    return await board(user.cafeId);
  } catch (e) {
    if (!(e instanceof OrderError)) console.error("payOrder gagal:", e);
    return { ok: false, message: "Gagal mencatat pembayaran. Coba lagi." };
  }
}

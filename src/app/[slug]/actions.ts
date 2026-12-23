"use server";

import { createOrder, getOrderProgress, OrderError, type OrderProgress } from "@/lib/orders";
import { orderErrorMessage } from "@/lib/order-messages";

export type SubmitInput = {
  slug: string; token: string; customerName: string;
  lines: { itemId: string; qty: number; optionIds: string[]; note: string }[];
};
export type SubmitResult = { ok: true; orderId: string; code: string; subtotal: number } | { ok: false; message: string };

// Server Action: dipanggil dari browser, jadi SEMUA input dianggap tidak tepercaya.
// Harga tidak dikirim dari klien; server menghitung ulang dari database.
export async function submitOrder(input: SubmitInput): Promise<SubmitResult> {
  try {
    if (!input || typeof input.slug !== "string" || typeof input.token !== "string" || !Array.isArray(input.lines)) {
      throw new OrderError("ITEMS_INVALID");
    }
    const res = await createOrder({
      slug: input.slug,
      token: input.token,
      customerName: typeof input.customerName === "string" ? input.customerName : undefined,
      items: input.lines.slice(0, 31).map((l) => ({
        menuItemId: l?.itemId, quantity: l?.qty,
        optionIds: Array.isArray(l?.optionIds) ? l.optionIds : [],
        note: typeof l?.note === "string" ? l.note : undefined,
      })),
    });
    return { ok: true, orderId: res.orderId, code: res.code, subtotal: res.subtotal };
  } catch (e) {
    if (!(e instanceof OrderError)) console.error("submitOrder gagal:", e);
    return { ok: false, message: orderErrorMessage(e) };
  }
}

// Polling status dari halaman tiket. Hanya mengembalikan status ringan; ID pesanan = UUID acak.
export async function pollOrder(orderId: string): Promise<OrderProgress | null> {
  try {
    return typeof orderId === "string" ? await getOrderProgress(orderId) : null;
  } catch (e) {
    console.error("pollOrder gagal:", e);
    return null;
  }
}

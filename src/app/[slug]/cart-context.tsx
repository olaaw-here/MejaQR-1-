"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { addLine, cartTotals, parseStoredCart, removeLine, setLineQty, type CartLine } from "@/lib/cart";

type CartApi = {
  lines: CartLine[]; count: number; total: number;
  add: (line: CartLine) => void; setQty: (key: string, qty: number) => void; remove: (key: string) => void; clear: () => void;
};
const Ctx = createContext<CartApi | null>(null);

// Keranjang tersimpan di perangkat per kafe (bertahan saat halaman dimuat ulang).
export function CartProvider({ slug, children }: { slug: string; children: React.ReactNode }) {
  const storageKey = `mejaqr-cart:${slug}`;
  const [lines, setLines] = useState<CartLine[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- membaca penyimpanan browser hanya bisa setelah mount
      if (raw) setLines(parseStoredCart(JSON.parse(raw)));
    } catch { /* penyimpanan diblokir / data rusak: mulai dari keranjang kosong */ }
    setReady(true);
  }, [storageKey]);

  useEffect(() => {
    if (!ready) return; // jangan menimpa data tersimpan sebelum selesai dibaca
    try {
      if (lines.length) localStorage.setItem(storageKey, JSON.stringify(lines));
      else localStorage.removeItem(storageKey);
    } catch { /* abaikan */ }
  }, [lines, ready, storageKey]);

  const add = useCallback((l: CartLine) => setLines((cur) => addLine(cur, l)), []);
  const setQty = useCallback((k: string, q: number) => setLines((cur) => setLineQty(cur, k, q)), []);
  const remove = useCallback((k: string) => setLines((cur) => removeLine(cur, k)), []);
  const clear = useCallback(() => {
    // hapus penyimpanan SEKARANG (bukan menunggu efek) agar pesanan yang sudah terkirim tidak sempat terkirim ulang
    try { localStorage.removeItem(storageKey); } catch { /* abaikan */ }
    setLines([]);
  }, [storageKey]);

  const value = useMemo<CartApi>(() => ({ lines, ...cartTotals(lines), add, setQty, remove, clear }), [lines, add, setQty, remove, clear]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCart(): CartApi {
  const c = useContext(Ctx);
  if (!c) throw new Error("useCart harus dipakai di dalam <CartProvider>");
  return c;
}

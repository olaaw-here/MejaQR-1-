"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { reconcile, viewTotals, type Catalog, type ViewLine } from "@/lib/cart";
import { formatRupiah } from "@/lib/format";
import { CafeHeader } from "@/components/cafe-header";
import { ArrowLeftIcon, CheckIcon, MinusIcon, PlusIcon, ReceiptIcon, SendIcon, TrashIcon } from "@/components/icons";
import { useCart } from "../cart-context";
import { submitOrder as realSubmit, type SubmitInput, type SubmitResult } from "../actions";

type Props = {
  slug: string; cafeName: string; logoUrl: string | null;
  tableNumber: string | null; token: string | null; catalog: Catalog;
  submit?: (input: SubmitInput) => Promise<SubmitResult>; // dapat diganti saat pengujian
};

const PROBLEM_TEXT = {
  gone: "Menu ini sudah tidak ada. Hapus untuk melanjutkan.",
  unavailable: "Sedang habis. Hapus untuk melanjutkan.",
  changed: "Pilihannya sudah berubah. Hapus lalu pilih ulang dari menu.",
} as const;

export function OrderView({ slug, cafeName, logoUrl, tableNumber, token, catalog, submit = realSubmit }: Props) {
  const cart = useCart();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ id: string; code: string; subtotal: number } | null>(null);
  const [pending, startTransition] = useTransition();

  const lines = useMemo(() => reconcile(cart.lines, catalog), [cart.lines, catalog]);
  const totals = viewTotals(lines);
  const menuHref = `/${slug}${token ? `?t=${encodeURIComponent(token)}` : ""}`;
  const canSend = !!token && lines.length > 0 && !totals.hasProblem && !pending;

  function send() {
    if (!canSend || !token) return;
    setError(null);
    startTransition(async () => {
      const res = await submit({
        slug, token, customerName: name,
        lines: cart.lines.map((l) => ({ itemId: l.itemId, qty: l.qty, optionIds: l.optionIds, note: l.note })),
      });
      if (!res.ok) { setError(res.message); return; }
      try {
        // simpan untuk layar status pesanan berikutnya
        const key = `mejaqr-orders:${slug}`;
        const prev = JSON.parse(localStorage.getItem(key) ?? "[]");
        localStorage.setItem(key, JSON.stringify([{ id: res.orderId, code: res.code, at: Date.now() }, ...(Array.isArray(prev) ? prev : [])].slice(0, 10)));
      } catch { /* penyimpanan diblokir: tidak masalah */ }
      cart.clear();
      setDone({ id: res.orderId, code: res.code, subtotal: res.subtotal });
    });
  }

  return (
    <div className="mx-auto min-h-dvh w-full max-w-[440px] bg-cream md:border-x md:border-line">
      <div className="border-b border-line pt-[env(safe-area-inset-top)]">
        <CafeHeader name={cafeName} logoUrl={logoUrl} tableNumber={tableNumber} />
      </div>

      {done ? (
        <main className="px-4 pb-10 pt-10 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-accent text-card"><CheckIcon className="h-6 w-6" /></span>
          <h1 className="mt-4 font-serif text-2xl font-semibold">Pesanan terkirim</h1>
          <p className="mt-1 text-sm text-muted">Nomor antrean Anda</p>
          <p className="mt-1 font-serif text-5xl font-semibold tabular-nums" data-testid="order-code">{done.code}</p>
          <p className="mt-3 text-sm text-muted">Meja {tableNumber} · Total {formatRupiah(done.subtotal)}</p>
          <p className="mx-auto mt-5 max-w-[300px] text-sm text-muted">Barista sedang menyiapkan pesanan. Ambil di counter dan bayar di kasir saat nomor Anda dipanggil.</p>
          <div className="mt-8 flex flex-col gap-2">
            <Link href={`/${slug}/status/${done.id}${token ? `?t=${encodeURIComponent(token)}` : ""}`} className="flex h-12 items-center justify-center rounded-xl bg-accent text-[15px] font-semibold text-card">Lihat Status Pesanan</Link>
            <Link href={menuHref} className="flex h-11 items-center justify-center rounded-xl border border-line bg-card text-sm font-medium">Kembali ke menu</Link>
          </div>
        </main>
      ) : (
        <main className="space-y-4 px-4 pb-[max(2rem,env(safe-area-inset-bottom))] pt-4">
          <div className="flex items-center justify-between">
            <Link href={menuHref} className="-ml-1 inline-flex h-10 items-center gap-2 rounded-lg px-1 text-[15px] font-medium">
              <ArrowLeftIcon className="h-5 w-5" /> Menu
            </Link>
            {tableNumber && <span className="rounded-full bg-tile px-3 py-1 text-[11px] font-medium uppercase tracking-wide text-muted">Dine-in · Meja {tableNumber}</span>}
          </div>

          <div>
            <h1 className="font-serif text-[28px] font-semibold leading-tight">Pesanan{tableNumber ? ` Meja ${tableNumber}` : ""}</h1>
            <p className="mt-1 text-sm text-muted">Periksa kembali pesanan sebelum dikirim.</p>
          </div>

          {!token && (
            <p role="alert" className="rounded-xl border border-accent bg-card px-4 py-3 text-sm">
              QR meja tidak terbaca, jadi pesanan belum bisa dikirim. Scan ulang QR di meja Anda.
            </p>
          )}

          {lines.length === 0 ? (
            <div className="rounded-xl border border-line bg-card px-4 py-12 text-center">
              <p className="font-serif text-lg font-semibold">Pesanan masih kosong</p>
              <p className="mt-1 text-sm text-muted">Pilih menu dulu, lalu kembali ke sini.</p>
              <Link href={menuHref} className="mt-4 inline-flex h-10 items-center rounded-xl bg-accent px-4 text-sm font-medium text-card">Lihat menu</Link>
            </div>
          ) : (
            <>
              <div className="flex justify-end text-[11px] font-medium uppercase tracking-wide text-muted">{totals.count} item</div>
              <ul className="space-y-3">
                {lines.map((l) => (
                  <LineCard key={l.key} line={l} onQty={(q) => cart.setQty(l.key, q)} onRemove={() => cart.remove(l.key)} />
                ))}
              </ul>

              <section className="rounded-xl border border-line bg-card p-4">
                <div className="flex items-baseline justify-between">
                  <label htmlFor="customer-name" className="text-[15px] font-medium">Nama Pemesan</label>
                  <span className="text-[11px] font-medium uppercase tracking-wide text-muted">Opsional</span>
                </div>
                <p className="mt-1 text-[13px] text-muted">Untuk memanggil pesanan saat siap diambil.</p>
                <input
                  id="customer-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={60}
                  autoComplete="given-name"
                  placeholder="Contoh: Budi atau Kak Sarah"
                  className="mt-3 h-12 w-full rounded-xl border border-line bg-cream px-4 text-base outline-none placeholder:text-muted/70 focus:border-accent"
                />
              </section>

              <section className="rounded-xl border border-line bg-card p-4">
                <h2 className="font-serif text-lg font-semibold">Rincian Pembayaran</h2>
                <div className="mt-3 flex justify-between text-[15px]"><span className="text-muted">Subtotal pesanan</span><span className="tabular-nums">{formatRupiah(totals.total)}</span></div>
                <div className="mt-3 flex items-end justify-between border-t border-line pt-3">
                  <span className="font-serif text-lg font-semibold">Total Pembayaran</span>
                  <span className="font-serif text-2xl font-semibold tabular-nums text-accent">{formatRupiah(totals.total)}</span>
                </div>
              </section>

              <section className="flex gap-3 rounded-xl bg-tile p-4">
                <ReceiptIcon className="mt-0.5 h-6 w-6 shrink-0 text-accent" />
                <div>
                  <h2 className="text-[15px] font-medium">Pembayaran di Kasir</h2>
                  <p className="mt-0.5 text-[13px] leading-relaxed text-muted">Bayar tunai atau QRIS di kasir saat nomor pesanan Anda dipanggil.</p>
                </div>
              </section>

              {error && <p role="alert" className="rounded-xl border border-accent bg-card px-4 py-3 text-sm text-accent">{error}</p>}

              <button
                type="button"
                onClick={send}
                disabled={!canSend}
                className="flex h-14 w-full items-center justify-between rounded-xl bg-accent px-5 text-[15px] font-semibold text-card shadow-md enabled:active:scale-[0.99] disabled:bg-faint"
              >
                <span className="flex items-center gap-2.5"><SendIcon className="h-5 w-5" />{pending ? "Mengirim…" : "Kirim Pesanan ke Barista"}</span>
                <span className="tabular-nums">{formatRupiah(totals.total)}</span>
              </button>
              <p className="text-center text-xs text-muted">
                {totals.hasProblem ? "Hapus menu yang bermasalah untuk melanjutkan." : "Pesanan langsung diterima barista setelah dikirim."}
              </p>
            </>
          )}
        </main>
      )}
    </div>
  );
}

function LineCard({ line, onQty, onRemove }: { line: ViewLine; onQty: (q: number) => void; onRemove: () => void }) {
  const bad = line.problem !== null;
  return (
    <li className={"rounded-xl border bg-card p-4 " + (bad ? "border-accent" : "border-line")}>
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-serif text-[17px] font-semibold leading-snug">{line.name}</h3>
        <span className="shrink-0 font-semibold tabular-nums text-accent">{formatRupiah(line.currentUnit * line.qty)}</span>
      </div>
      {line.optionNames.length > 0 && <p className="mt-1 text-[13px] leading-relaxed text-muted">{line.optionNames.join(" · ")}</p>}
      {line.note && <p className="mt-2 inline-block rounded-md bg-tile px-2.5 py-1 text-xs text-muted">Catatan: {line.note}</p>}
      {bad && <p role="alert" className="mt-2 text-[13px] font-medium text-accent">{PROBLEM_TEXT[line.problem!]}</p>}
      <div className="mt-3 flex items-center justify-between">
        <button type="button" onClick={onRemove} aria-label={`Hapus ${line.name}`} className="inline-flex h-9 items-center gap-1.5 text-[13px] text-muted">
          <TrashIcon className="h-[18px] w-[18px]" /> Hapus
        </button>
        <div className="flex items-center gap-2" role="group" aria-label={`Jumlah ${line.name}`}>
          <button type="button" aria-label={`Kurangi ${line.name}`} disabled={line.qty <= 1} onClick={() => onQty(line.qty - 1)}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-line text-muted enabled:active:scale-95 disabled:opacity-40"><MinusIcon className="h-4 w-4" /></button>
          <span className="w-6 text-center text-base font-semibold tabular-nums" aria-live="polite">{line.qty}</span>
          <button type="button" aria-label={`Tambah ${line.name}`} disabled={line.qty >= 50 || bad} onClick={() => onQty(line.qty + 1)}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-accent text-card enabled:active:scale-95 disabled:opacity-40"><PlusIcon className="h-4 w-4" /></button>
        </div>
      </div>
    </li>
  );
}

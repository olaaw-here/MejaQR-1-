"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { OrderProgress, OrderSnapshot } from "@/lib/orders";
import { formatRupiah } from "@/lib/format";
import { CafeHeader } from "@/components/cafe-header";
import { ArrowLeftIcon, CheckIcon, ChevronDownIcon, PlusIcon, ReceiptIcon } from "@/components/icons";
import { pollOrder } from "../../actions";

type Props = {
  snapshot: OrderSnapshot; token: string | null;
  poll?: (orderId: string) => Promise<OrderProgress | null>; // dapat diganti saat pengujian
  pollMs?: number;
};

const STEPS = [
  { key: "received", title: "Pesanan Diterima", sub: "Tiket pesanan masuk ke barista" },
  { key: "preparing", title: "Sedang Diracik", sub: "Barista menyiapkan pesanan" },
  { key: "ready", title: "Siap Diambil di Counter", sub: "Tunggu nomor antrean dipanggil" },
] as const;

// index langkah yang sedang berjalan (0-2); 3 = semua selesai
const stage = (s: OrderProgress["status"]) => (s === "received" ? 0 : s === "preparing" ? 1 : s === "ready" ? 2 : 3);

const HEADLINE: Record<OrderProgress["status"], { title: string; text: (table: string) => string }> = {
  received: { title: "Pesanan Diterima Barista", text: (t) => `Menunggu giliran diracik untuk Meja ${t}.` },
  preparing: { title: "Sedang Diracik", text: (t) => `Barista sedang menyiapkan pesanan untuk Meja ${t}.` },
  ready: { title: "Siap Diambil!", text: () => "Ambil pesanan di counter dan bayar di kasir." },
  completed: { title: "Pesanan Selesai", text: () => "Terima kasih, selamat menikmati." },
  cancelled: { title: "Pesanan Dibatalkan", text: () => "Hubungi barista jika ada pertanyaan." },
};

export function StatusView({ snapshot, token, poll = pollOrder, pollMs = 5000 }: Props) {
  const [progress, setProgress] = useState<OrderProgress>({ status: snapshot.status, paymentStatus: snapshot.paymentStatus, times: snapshot.times });
  const status = progress.status;
  const finished = status === "completed" || status === "cancelled";

  // Polling: berhenti saat selesai, menunda saat tab tersembunyi, memperlambat saat jaringan bermasalah
  useEffect(() => {
    if (finished) return;
    let stopped = false, timer: ReturnType<typeof setTimeout> | undefined, delay = pollMs;
    const tick = async () => {
      if (stopped) return;
      if (document.hidden) { timer = setTimeout(tick, delay); return; }
      let next: OrderProgress | null = null, failed = false;
      try { next = await poll(snapshot.id); } catch { failed = true; }
      if (stopped) return;
      if (next) { setProgress(next); delay = pollMs; } else { failed = true; }
      if (failed) delay = Math.min(delay * 2, 30_000);
      if (!next || (next.status !== "completed" && next.status !== "cancelled")) timer = setTimeout(tick, delay);
    };
    timer = setTimeout(tick, delay);
    const onVisible = () => { if (!document.hidden) { clearTimeout(timer); timer = setTimeout(tick, 0); } };
    document.addEventListener("visibilitychange", onVisible);
    return () => { stopped = true; clearTimeout(timer); document.removeEventListener("visibilitychange", onVisible); };
  }, [finished, poll, pollMs, snapshot.id]);

  // saat pesanan siap: judul tab berubah + getar singkat (jika didukung perangkat)
  const prev = useRef(status);
  useEffect(() => {
    const original = document.title;
    if (status === "ready") document.title = `Siap diambil · ${snapshot.code}`;
    if (prev.current !== "ready" && status === "ready") navigator.vibrate?.(200);
    prev.current = status;
    return () => { document.title = original; };
  }, [status, snapshot.code]);

  const base = `/${snapshot.cafeSlug}`;
  const menuHref = token ? `${base}?t=${encodeURIComponent(token)}` : base;
  const head = HEADLINE[status];
  const current = stage(status);
  const ready = status === "ready";
  const cancelled = status === "cancelled";

  return (
    <div className="mx-auto min-h-dvh w-full max-w-[440px] bg-cream md:border-x md:border-line">
      <div className="border-b border-line pt-[env(safe-area-inset-top)]">
        <CafeHeader name={snapshot.cafeName} logoUrl={snapshot.cafeLogoUrl} tableNumber={snapshot.tableNumber} />
      </div>

      <main className="space-y-4 px-4 pb-[max(2rem,env(safe-area-inset-bottom))] pt-4">
        <div className="flex items-center justify-between">
          <Link href={menuHref} className="-ml-1 inline-flex h-10 items-center gap-2 rounded-lg px-1 text-[15px] font-medium">
            <ArrowLeftIcon className="h-5 w-5" /> Menu Utama
          </Link>
          <span className="text-[11px] font-medium uppercase tracking-widest text-muted">Tiket Digital</span>
        </div>

        {!cancelled && (
          <div className="grid grid-cols-2 gap-1 rounded-xl border border-line bg-tile p-1 text-[13px] font-medium" aria-hidden>
            <span className={"rounded-lg py-2 text-center " + (current < 2 ? "bg-card shadow-sm" : "text-muted")}>1. Diracik</span>
            <span className={"rounded-lg py-2 text-center " + (current >= 2 ? "bg-card shadow-sm" : "text-muted")}>2. Siap Diambil</span>
          </div>
        )}

        <section
          aria-live="polite"
          className={"rounded-2xl border p-5 text-center " + (ready ? "border-accent bg-accent text-card" : "border-line bg-card")}
        >
          <span className={"inline-block rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-widest " + (ready ? "bg-card/20" : "bg-tile text-muted")}>
            No. Antrean Meja {snapshot.tableNumber}
          </span>
          <p className="mt-4 font-serif text-[64px] font-semibold leading-none tabular-nums" data-testid="queue-code">{snapshot.code}</p>
          <h1 className="mt-4 font-serif text-xl font-semibold" data-testid="headline">{head.title}</h1>
          <p className={"mx-auto mt-1 max-w-[290px] text-sm " + (ready ? "text-card/90" : "text-muted")}>{head.text(snapshot.tableNumber)}</p>
          <div className={"mt-5 flex items-center justify-between rounded-xl px-3.5 py-2.5 text-[13px] " + (ready ? "bg-card/15" : "bg-tile")}>
            <span>Waktu pesan: {progress.times.received ? `${progress.times.received} WIB` : "—"}</span>
            {snapshot.customerName && <span className="font-medium">Atas nama {snapshot.customerName}</span>}
          </div>
        </section>

        {!cancelled && (
          <section className="rounded-2xl border border-line bg-card p-5" aria-label="Perjalanan pesanan">
            <div className="flex items-center justify-between">
              <h2 className="text-[11px] font-semibold uppercase tracking-widest text-muted">Perjalanan Pesanan</h2>
              <span className="text-xs font-semibold text-accent">Langkah {Math.min(current + 1, 3)} dari 3</span>
            </div>
            <ol className="mt-4">
              {STEPS.map((s, i) => {
                const done = i < current, active = i === current;
                const time = progress.times[s.key];
                return (
                  <li key={s.key} className="relative flex gap-3 pb-5 last:pb-0" aria-current={active ? "step" : undefined}>
                    {i < STEPS.length - 1 && <span className={"absolute left-[15px] top-8 h-[calc(100%-2rem)] w-0.5 " + (done ? "bg-accent" : "bg-line")} aria-hidden />}
                    <span className={"z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full " + (done ? "bg-accent text-card" : active ? "bg-accent text-card ring-4 ring-accent/20" : "border border-line bg-card text-faint")}>
                      {done ? <CheckIcon className="h-4 w-4" /> : <span className={"h-2 w-2 rounded-full " + (active ? "bg-card" : "bg-line")} />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className={"text-[15px] font-semibold " + (done || active ? "" : "text-faint")}>{s.title}</p>
                        <span className="shrink-0 text-xs tabular-nums text-muted">{done || active ? (time ?? "") : "—"}</span>
                      </div>
                      <p className={"text-[13px] " + (done || active ? "text-muted" : "text-faint")}>
                        {i === 2 && active ? "Ambil pesanan di counter" : s.sub}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
        )}

        <details open className="group rounded-2xl border border-line bg-card">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-5 [&::-webkit-details-marker]:hidden">
            <span className="flex items-center gap-3">
              <ReceiptIcon className="h-6 w-6 text-accent" />
              <span>
                <span className="block text-[15px] font-semibold">Ringkasan Pesanan</span>
                <span className="block text-[13px] text-muted">{snapshot.items.reduce((s, i) => s + i.quantity, 0)} item · Meja {snapshot.tableNumber}</span>
              </span>
            </span>
            <span className="flex items-center gap-2">
              <span className="font-semibold tabular-nums text-accent">{formatRupiah(snapshot.subtotal)}</span>
              <ChevronDownIcon className="h-5 w-5 text-muted transition-transform group-open:rotate-180" />
            </span>
          </summary>
          <div className="space-y-3 px-5 pb-5">
            <ul className="space-y-2">
              {snapshot.items.map((i, idx) => (
                <li key={idx} className="rounded-xl bg-tile/60 px-3.5 py-3">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-[15px] font-medium">{i.quantity}x {i.name}</p>
                    <p className="shrink-0 text-[15px] font-semibold tabular-nums">{formatRupiah(i.unitPrice * i.quantity)}</p>
                  </div>
                  {i.options.length > 0 && <p className="mt-0.5 text-[13px] text-muted">{i.options.join(" · ")}</p>}
                  {i.note && <p className="mt-1 text-[13px] text-muted">Catatan: {i.note}</p>}
                </li>
              ))}
            </ul>
            <div className="flex items-end justify-between border-t border-line pt-3">
              <span className="font-semibold">Total Tagihan</span>
              <span className="font-serif text-xl font-semibold tabular-nums text-accent">{formatRupiah(snapshot.subtotal)}</span>
            </div>
            <p className="rounded-xl bg-tile px-3.5 py-3 text-[13px] text-muted">
              {progress.paymentStatus === "paid" ? "Pembayaran sudah diterima. Terima kasih!" : cancelled ? "Pesanan dibatalkan, tidak ada tagihan." : "Pembayaran di kasir saat pengambilan (tunai atau QRIS)."}
            </p>
          </div>
        </details>

        <div className="space-y-2 pt-1 text-center">
          <p className="text-[13px] text-muted">Ingin menambah pesanan? Pesan lagi langsung dari meja ini.</p>
          <Link href={menuHref} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-line bg-card text-[15px] font-medium">
            <PlusIcon className="h-5 w-5 text-accent" /> Pesan Menu Lainnya
          </Link>
        </div>
      </main>
    </div>
  );
}

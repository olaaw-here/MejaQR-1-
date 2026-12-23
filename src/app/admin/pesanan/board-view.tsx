"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { fmtClock, formatRupiah } from "@/lib/format";
import { agoLabel, groupByStatus, isLate, newReceivedIds, waitMinutes, type BoardOrder } from "@/lib/board";
import type { OrderStatus } from "@/lib/orders";
import { ArrowRightIcon, BellIcon, BellOffIcon, CheckIcon, UserIcon } from "@/components/icons";
import { AdminNav, LogoutButton } from "@/components/admin-chrome";
import { advanceOrder, fetchBoard, payOrder, type BoardResult } from "./actions";

type Api = {
  fetchBoard: () => Promise<BoardResult>;
  advance: (id: string, status: OrderStatus) => Promise<BoardResult>;
  pay: (id: string, method: "cash" | "qris") => Promise<BoardResult>;
};
const realApi: Api = { fetchBoard, advance: advanceOrder, pay: payOrder };

type Props = {
  cafeName: string; timezone: string; userName: string;
  initial: { orders: BoardOrder[]; now: number };
  api?: Api; chime?: () => void; pollMs?: number; isOwner?: boolean;
};

// Bunyi notifikasi pendek lewat WebAudio (tanpa file audio). Harus diaktifkan lewat ketukan agar browser mengizinkan.
let audioCtx: AudioContext | null = null;
export function primeAudio() {
  try {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Ctor) { audioCtx ??= new Ctor(); void audioCtx.resume(); }
  } catch { /* tidak didukung */ }
}
export function playChime() {
  const ctx = audioCtx; if (!ctx) return;
  [880, 1175].forEach((f, i) => {
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + i * 0.16;
    o.frequency.value = f; o.type = "sine";
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.32);
  });
}

const COLUMNS = [
  { key: "received", title: "Diterima", sub: "Antrean masuk", next: "preparing", action: "Proses Pesanan" },
  { key: "preparing", title: "Diproses", sub: "Sedang diracik", next: "ready", action: "Tandai Siap Saji" },
  { key: "ready", title: "Siap", sub: "Tinggal diambil", next: "completed", action: "Selesai / Sudah Diambil" },
] as const;

function tickSubscribe(cb: () => void) { const id = setInterval(cb, 15_000); return () => clearInterval(id); }

export function BoardView({ cafeName, timezone, userName, initial, api = realApi, chime = playChime, pollMs = 4000, isOwner = false }: Props) {
  const [orders, setOrders] = useState<BoardOrder[]>(initial.orders);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<Set<string>>(new Set());
  const [armed, setArmed] = useState<string | null>(null); // pesanan yang menunggu konfirmasi batal
  const [tab, setTab] = useState<(typeof COLUMNS)[number]["key"]>("received");
  const [chimeOn, setChimeOn] = useState(false);
  const seen = useRef(new Set(initial.orders.map((o) => o.id)));
  const chimeOnRef = useRef(false);
  useEffect(() => { chimeOnRef.current = chimeOn; });
  const now = useSyncExternalStore(tickSubscribe, () => Math.floor(Date.now() / 15_000) * 15_000, () => initial.now);

  const apply = useCallback((res: BoardResult) => {
    if (!res.ok) { setNotice(res.message); return false; }
    const fresh = newReceivedIds(seen.current, res.orders);
    res.orders.forEach((o) => seen.current.add(o.id));
    if (fresh.length > 0 && chimeOnRef.current) chime();
    setOrders(res.orders);
    setNotice(res.notice ?? null);
    return true;
  }, [chime]);

  // polling: tiap beberapa detik saat tab terlihat; melambat saat gagal
  useEffect(() => {
    let stopped = false, timer: ReturnType<typeof setTimeout> | undefined, delay = pollMs;
    const tick = async () => {
      if (stopped) return;
      if (!document.hidden) {
        try { const ok = apply(await api.fetchBoard()); delay = ok ? pollMs : Math.min(delay * 2, 30_000); }
        catch { delay = Math.min(delay * 2, 30_000); }
      }
      if (!stopped) timer = setTimeout(tick, delay);
    };
    timer = setTimeout(tick, delay);
    const onVisible = () => { if (!document.hidden) { clearTimeout(timer); timer = setTimeout(tick, 0); } };
    document.addEventListener("visibilitychange", onVisible);
    return () => { stopped = true; clearTimeout(timer); document.removeEventListener("visibilitychange", onVisible); };
  }, [api, apply, pollMs]);

  const groups = useMemo(() => groupByStatus(orders), [orders]);
  useEffect(() => {
    const original = document.title, n = groups.received.length;
    document.title = n > 0 ? `(${n}) Barista · MejaQR` : "Barista · MejaQR";
    return () => { document.title = original; };
  }, [groups.received.length]);

  async function run(id: string, fn: () => Promise<BoardResult>) {
    setBusy((b) => new Set(b).add(id)); setArmed(null);
    try { apply(await fn()); } catch { setNotice("Koneksi bermasalah. Coba lagi."); }
    finally { setBusy((b) => { const n = new Set(b); n.delete(id); return n; }); }
  }

  function toggleChime() {
    if (!chimeOn) { primeAudio(); chime(); } // ketukan = izin audio; bunyi percobaan
    setChimeOn(!chimeOn);
  }

  return (
    <div className="min-h-dvh bg-cream">
      <header className="sticky top-0 z-30 border-b border-line bg-cream pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
          <div className="flex items-center gap-3">
            <h1 className="font-serif text-xl font-semibold">{cafeName}</h1>
            <span className="rounded bg-tile px-2 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-muted">Papan Barista</span>
            <AdminNav current="pesanan" showTables={isOwner} />
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden text-xs tabular-nums text-muted sm:inline" aria-label="Jam sekarang">{fmtClock(now, timezone)} WIB</span>
            <button type="button" onClick={toggleChime} aria-pressed={chimeOn}
              className={"inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-medium " + (chimeOn ? "border-accent bg-accent text-card" : "border-line bg-card text-muted")}>
              {chimeOn ? <BellIcon className="h-4 w-4" /> : <BellOffIcon className="h-4 w-4" />}
              {chimeOn ? "Bunyi aktif" : "Bunyi mati"}
            </button>
            <LogoutButton userName={userName} />
          </div>
        </div>
        <nav className="mx-auto grid max-w-[1200px] grid-cols-3 gap-1 px-4 pb-2 md:hidden" aria-label="Kolom pesanan">
          {COLUMNS.map((c) => (
            <button key={c.key} type="button" onClick={() => setTab(c.key)} aria-pressed={tab === c.key}
              className={"rounded-lg py-2 text-[13px] font-medium " + (tab === c.key ? "bg-accent text-card" : "border border-line bg-card text-muted")}>
              {c.title} <span className="tabular-nums">{groups[c.key].length}</span>
            </button>
          ))}
        </nav>
      </header>

      {notice && <p role="status" className="mx-auto mt-3 max-w-[1200px] rounded-xl border border-accent bg-card px-4 py-2.5 text-sm text-accent">{notice}</p>}

      <main className="mx-auto grid max-w-[1200px] gap-4 px-4 py-4 md:grid-cols-3">
        {COLUMNS.map((col) => (
          <section key={col.key} aria-labelledby={`col-${col.key}`} className={"rounded-2xl bg-tile/60 p-3 " + (tab === col.key ? "" : "hidden md:block")}>
            <div className="flex items-center justify-between px-1 pb-3 pt-1">
              <h2 id={`col-${col.key}`} className="flex items-center gap-2 font-serif text-lg font-semibold">
                <span className={"h-2.5 w-2.5 rounded-full " + (col.key === "received" ? "bg-accent" : col.key === "preparing" ? "bg-ink/60" : "bg-faint")} />
                {col.title}
                <span className="rounded-full bg-card px-2 py-0.5 text-xs tabular-nums" data-testid={`count-${col.key}`}>{groups[col.key].length}</span>
              </h2>
              <span className="text-[11px] font-medium uppercase tracking-wider text-muted">{col.sub}</span>
            </div>
            {groups[col.key].length === 0 ? (
              <p className="rounded-xl border border-dashed border-line px-4 py-10 text-center text-sm text-muted">Belum ada pesanan</p>
            ) : (
              <ul className="space-y-3">
                {groups[col.key].map((o) => (
                  <OrderCard key={o.id} order={o} now={now} timezone={timezone} action={col.action} busy={busy.has(o.id)}
                    armed={armed === o.id} onArm={(v) => setArmed(v ? o.id : null)}
                    onAdvance={(status) => run(o.id, () => api.advance(o.id, status))}
                    onPay={(m) => run(o.id, () => api.pay(o.id, m))} next={col.next} />
                ))}
              </ul>
            )}
          </section>
        ))}
      </main>
    </div>
  );
}

function OrderCard({ order: o, now, timezone, action, next, busy, armed, onArm, onAdvance, onPay }: {
  order: BoardOrder; now: number; timezone: string; action: string; next: OrderStatus; busy: boolean; armed: boolean;
  onArm: (v: boolean) => void; onAdvance: (s: OrderStatus) => void; onPay: (m: "cash" | "qris") => void;
}) {
  const late = isLate(o, now);
  const min = waitMinutes(o, now);
  const badge = late ? `Terlambat (${min} mnt)` : o.status === "received" ? agoLabel(min) : o.status === "preparing" ? `Diracik ${min} mnt` : `Siap ${min} mnt`;
  const canCancel = o.status === "received" || o.status === "preparing";
  const count = o.items.reduce((s, i) => s + i.quantity, 0);

  return (
    <li className={"rounded-xl border bg-card p-4 " + (o.status === "received" ? "border-l-4 border-accent" : "border-line")} aria-label={`Pesanan ${o.code}`}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className={"font-serif text-[28px] font-semibold leading-none " + (o.status === "ready" ? "text-muted" : "text-accent")}>{o.code}</span>
            <span className="rounded bg-tile px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider">Meja {o.tableNumber}</span>
          </div>
          <p className="mt-1.5 flex items-center gap-1.5 text-[13px] text-muted"><UserIcon className="h-3.5 w-3.5" />{o.customerName ?? "Tanpa nama"}</p>
        </div>
        <div className="text-right">
          <span className={"inline-block rounded px-2 py-0.5 text-[11px] font-medium " + (late ? "bg-accent text-card" : "bg-tile text-muted")}>{badge}</span>
          <p className="mt-1 text-xs tabular-nums text-muted">{fmtClock(o.createdAt, timezone)}</p>
        </div>
      </div>

      <ul className="mt-3 space-y-2.5">
        {o.items.map((i, idx) => (
          <li key={idx}>
            <p className="font-serif text-[16px] font-semibold leading-snug"><span className="text-accent">{i.quantity}x</span> {i.name}</p>
            {i.options.length > 0 && <p className="text-[13px] text-muted">{i.options.join(" · ")}</p>}
            {i.note && <p className="mt-1 inline-block rounded bg-tile px-2 py-1 text-xs"><strong className="font-semibold">Catatan:</strong> {i.note}</p>}
          </li>
        ))}
      </ul>
      {o.note && <p className="mt-2 rounded bg-tile px-2 py-1 text-xs"><strong className="font-semibold">Catatan pesanan:</strong> {o.note}</p>}

      <div className="mt-3 flex items-center justify-between border-t border-line pt-3 text-sm">
        <span className="text-muted">{count} item</span>
        <span className="font-semibold tabular-nums">{formatRupiah(o.subtotal)}</span>
      </div>

      <div className="mt-2 flex items-center justify-between gap-2 text-xs">
        {o.paymentStatus === "paid" ? (
          <span className="inline-flex items-center gap-1 font-medium text-muted"><CheckIcon className="h-3.5 w-3.5" />Lunas · {o.paymentMethod === "qris" ? "QRIS" : "Tunai"}</span>
        ) : (
          <>
            <span className="text-muted">Belum dibayar</span>
            <span className="flex gap-1.5">
              <button type="button" disabled={busy} onClick={() => onPay("cash")} aria-label={`Terima tunai ${o.code}`} className="h-8 rounded-lg border border-line px-2.5 font-medium disabled:opacity-50">Terima Tunai</button>
              <button type="button" disabled={busy} onClick={() => onPay("qris")} aria-label={`Terima QRIS ${o.code}`} className="h-8 rounded-lg border border-line px-2.5 font-medium disabled:opacity-50">Terima QRIS</button>
            </span>
          </>
        )}
      </div>

      <button type="button" disabled={busy} onClick={() => onAdvance(next)} aria-label={`${action} ${o.code}`}
        className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-accent text-[15px] font-semibold text-card enabled:active:scale-[0.99] disabled:bg-faint">
        {busy ? "Memproses…" : (<>{action}{o.status === "received" && <ArrowRightIcon className="h-4 w-4" />}</>)}
      </button>

      {canCancel && (
        <div className="mt-2 text-center">
          {armed ? (
            <span className="inline-flex items-center gap-3 text-xs">
              <span className="text-muted">Batalkan pesanan ini?</span>
              <button type="button" disabled={busy} onClick={() => onAdvance("cancelled")} className="font-semibold text-accent underline underline-offset-2" aria-label={`Ya, batalkan ${o.code}`}>Ya, batalkan</button>
              <button type="button" onClick={() => onArm(false)} className="text-muted">Tidak</button>
            </span>
          ) : (
            <button type="button" onClick={() => onArm(true)} className="text-xs text-muted underline underline-offset-2" aria-label={`Batalkan ${o.code}`}>Batalkan</button>
          )}
        </div>
      )}
    </li>
  );
}

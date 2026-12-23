"use client";

import { useState } from "react";
import type { AdminTable } from "@/lib/admin-tables";
import { buildMenuUrl, isLocalBase } from "@/lib/qr";
import { downloadSticker } from "@/lib/sticker";
import { AdminNav, LogoutButton } from "@/components/admin-chrome";
import { QrSvg } from "@/components/qr-svg";
import { Sheet } from "@/components/sheet";
import { DotsVerticalIcon, DownloadIcon, PrinterIcon } from "@/components/icons";
import * as real from "./actions";
import type { TableResult } from "@/lib/admin-tables-run";

export type TableApi = {
  createTables: typeof real.createTables; renameTable: typeof real.renameTable; toggleTable: typeof real.toggleTable;
  newTableToken: typeof real.newTableToken; removeTable: typeof real.removeTable;
};
const realApi: TableApi = { createTables: real.createTables, renameTable: real.renameTable, toggleTable: real.toggleTable, newTableToken: real.newTableToken, removeTable: real.removeTable };

type Dialog = { kind: "rename" | "token" | "delete"; table: AdminTable } | null;

export function TablesManager({ cafeName, slug, userName, baseUrl, initial, api = realApi, download = downloadSticker }: {
  cafeName: string; slug: string; userName: string; baseUrl: string; initial: AdminTable[];
  api?: TableApi; download?: (p: { url: string; cafeName: string; label: string }) => void;
}) {
  const [tables, setTables] = useState(initial);
  const [notice, setNotice] = useState<string | null>(null);
  const [single, setSingle] = useState("");
  const [range, setRange] = useState({ prefix: "", from: "", to: "" });
  const [busy, setBusy] = useState(false);
  const [menuOpen, setMenuOpen] = useState<string | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [newLabel, setNewLabel] = useState("");
  const local = isLocalBase(baseUrl);
  const urlOf = (t: AdminTable) => buildMenuUrl(baseUrl, slug, t.qrToken);

  function apply(res: TableResult): boolean {
    if (res.ok) { setTables(res.data); setNotice(null); return true; }
    setNotice(res.message); return false;
  }
  async function go(p: Promise<TableResult>) {
    setBusy(true);
    try { return apply(await p); } catch { setNotice("Koneksi bermasalah. Coba lagi."); return false; } finally { setBusy(false); }
  }

  // "Tambah beberapa": awalan + angka dari-sampai, mis. 11-20 -> "11".."20" (angka 1 digit diberi nol di depan: 01)
  function rangeLabels(): string[] | string {
    const from = Number(range.from), to = Number(range.to);
    if (!/^\d{1,3}$/.test(range.from) || !/^\d{1,3}$/.test(range.to)) return "Isi angka awal dan akhir.";
    if (to < from) return "Angka akhir harus sama atau lebih besar dari angka awal.";
    if (to - from + 1 > 50) return "Maksimal 50 meja sekali tambah.";
    const width = Math.max(2, String(to).length);
    return Array.from({ length: to - from + 1 }, (_, i) => `${range.prefix.trim()}${String(from + i).padStart(width, "0")}`);
  }

  return (
    <div className="min-h-dvh bg-cream pb-16">
      <header className="sticky top-0 z-30 border-b border-line bg-cream pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex max-w-[860px] flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <h1 className="font-serif text-xl font-semibold leading-tight">{cafeName}</h1>
              <p className="text-[10px] font-semibold uppercase tracking-widest text-accent">Admin · MejaQR</p>
            </div>
            <AdminNav current="meja" showTables />
          </div>
          <LogoutButton userName={userName} />
        </div>
      </header>

      <main className="mx-auto max-w-[860px] space-y-4 px-4 pt-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-serif text-2xl font-semibold">Meja &amp; QR</h2>
            <p className="mt-0.5 text-sm text-muted">Satu QR untuk satu meja. Tempel stikernya di meja.</p>
          </div>
          <a href="/admin/meja/cetak" target="_blank" rel="noopener"
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-card">
            <PrinterIcon className="h-4 w-4" />Cetak Semua QR
          </a>
        </div>

        <p className="rounded-xl bg-tile px-4 py-2.5 text-[13px] text-muted">QR mengarah ke: <strong className="break-all font-semibold text-ink">{baseUrl}</strong></p>
        {local && (
          <p role="alert" className="rounded-xl border border-accent bg-card px-4 py-3 text-sm text-accent">
            Alamat ini hanya bisa dibuka di jaringanmu sendiri. Pelanggan tidak akan bisa memindai QR ini. Deploy aplikasi dulu (atau isi <code>APP_BASE_URL</code>) sebelum mencetak.
          </p>
        )}
        {notice && <p role="alert" className="rounded-xl border border-accent bg-card px-4 py-2.5 text-sm text-accent">{notice}</p>}

        <section className="rounded-xl border border-line bg-card p-4" aria-label="Tambah meja">
          <form className="flex gap-2" onSubmit={async (e) => { e.preventDefault(); if (await go(api.createTables([single]))) setSingle(""); }}>
            <label className="sr-only" htmlFor="new-table">Nomor meja baru</label>
            <input id="new-table" value={single} onChange={(e) => setSingle(e.target.value)} maxLength={10} placeholder="Nomor meja baru, mis. 11 atau A1"
              className="h-12 min-w-0 flex-1 rounded-xl border border-line bg-cream px-4 text-base outline-none focus:border-accent" />
            <button type="submit" disabled={busy || !single.trim()} className="h-12 rounded-xl bg-accent px-5 text-[15px] font-semibold text-card disabled:bg-faint">Tambah</button>
          </form>
          <details className="mt-3">
            <summary className="cursor-pointer text-sm font-medium text-accent">Tambah beberapa sekaligus</summary>
            <form className="mt-3 flex flex-wrap items-end gap-2" onSubmit={async (e) => {
              e.preventDefault();
              const labels = rangeLabels();
              if (typeof labels === "string") { setNotice(labels); return; }
              if (await go(api.createTables(labels))) setRange({ prefix: "", from: "", to: "" });
            }}>
              <label className="text-xs text-muted">Awalan (opsional)<input value={range.prefix} onChange={(e) => setRange({ ...range, prefix: e.target.value })} maxLength={4} placeholder="A" className="mt-1 h-11 w-20 rounded-xl border border-line bg-cream px-3 text-base text-ink outline-none focus:border-accent" /></label>
              <label className="text-xs text-muted">Dari<input value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} inputMode="numeric" placeholder="11" className="mt-1 h-11 w-20 rounded-xl border border-line bg-cream px-3 text-base text-ink outline-none focus:border-accent" /></label>
              <label className="text-xs text-muted">Sampai<input value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} inputMode="numeric" placeholder="20" className="mt-1 h-11 w-20 rounded-xl border border-line bg-cream px-3 text-base text-ink outline-none focus:border-accent" /></label>
              <button type="submit" disabled={busy} className="h-11 rounded-xl border border-line bg-card px-4 text-sm font-semibold disabled:opacity-50">Tambah Rentang</button>
            </form>
          </details>
        </section>

        {tables.length === 0 ? (
          <p className="rounded-xl border border-dashed border-line px-4 py-12 text-center text-sm text-muted">Belum ada meja. Tambahkan meja pertama di atas.</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {tables.map((t) => (
              <li key={t.id} aria-label={`Meja ${t.tableNumber}`} className={"relative flex gap-3 rounded-xl border border-line bg-card p-3 " + (t.isActive ? "" : "opacity-70")}>
                <QrSvg url={urlOf(t)} label={`QR Meja ${t.tableNumber}`} className={"h-24 w-24 shrink-0 rounded-lg border border-line " + (t.isActive ? "" : "opacity-40")} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-serif text-xl font-semibold leading-tight">Meja {t.tableNumber}</p>
                      <p className="text-xs text-muted">{t.orderCount} pesanan{t.isActive ? "" : " · nonaktif"}</p>
                    </div>
                    <div className="relative">
                      <button type="button" aria-label={`Lainnya Meja ${t.tableNumber}`} aria-expanded={menuOpen === t.id} onClick={() => setMenuOpen(menuOpen === t.id ? null : t.id)}
                        className="flex h-9 w-9 items-center justify-center rounded-full text-muted hover:bg-tile"><DotsVerticalIcon className="h-5 w-5" /></button>
                      {menuOpen === t.id && (
                        <div role="menu" className="absolute right-0 top-10 z-20 w-40 overflow-hidden rounded-xl border border-line bg-card shadow-lg">
                          <button role="menuitem" type="button" onClick={() => { setMenuOpen(null); setNewLabel(t.tableNumber); setDialog({ kind: "rename", table: t }); }} className="block w-full px-3 py-2.5 text-left text-sm hover:bg-tile">Ubah nomor</button>
                          <button role="menuitem" type="button" onClick={() => { setMenuOpen(null); setDialog({ kind: "token", table: t }); }} className="block w-full px-3 py-2.5 text-left text-sm hover:bg-tile">Ganti QR</button>
                          <button role="menuitem" type="button" onClick={() => { setMenuOpen(null); setDialog({ kind: "delete", table: t }); }} className="block w-full px-3 py-2.5 text-left text-sm text-accent hover:bg-tile">Hapus</button>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <button type="button" onClick={() => { try { download({ url: urlOf(t), cafeName, label: t.tableNumber }); } catch { setNotice("Browser ini tidak bisa membuat gambar. Gunakan tombol Cetak."); } }}
                      aria-label={`Unduh PNG Meja ${t.tableNumber}`} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-[13px] font-medium"><DownloadIcon className="h-4 w-4" />PNG</button>
                    <a href={`/admin/meja/cetak?id=${t.id}`} target="_blank" rel="noopener" aria-label={`Cetak Meja ${t.tableNumber}`}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-[13px] font-medium"><PrinterIcon className="h-4 w-4" />Cetak</a>
                    <button type="button" role="switch" aria-checked={t.isActive} aria-label={`Aktif Meja ${t.tableNumber}`} disabled={busy} onClick={() => go(api.toggleTable(t.id, !t.isActive))}
                      className={"relative ml-auto h-6 w-11 shrink-0 rounded-full transition-colors " + (t.isActive ? "bg-accent" : "bg-line")}>
                      <span className={"absolute top-0.5 h-5 w-5 rounded-full bg-card shadow transition-all " + (t.isActive ? "left-[22px]" : "left-0.5")} />
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </main>

      {dialog?.kind === "rename" && (
        <Sheet title={`Ubah nomor Meja ${dialog.table.tableNumber}`} onClose={() => setDialog(null)} footer={
          <div className="flex gap-3">
            <button type="button" onClick={() => setDialog(null)} className="h-12 flex-1 rounded-xl border border-line bg-card text-[15px] font-medium">Batal</button>
            <button type="submit" form="rename-form" disabled={busy} className="h-12 flex-1 rounded-xl bg-accent text-[15px] font-semibold text-card disabled:bg-faint">Simpan</button>
          </div>}>
          <form id="rename-form" onSubmit={async (e) => { e.preventDefault(); if (await go(api.renameTable(dialog.table.id, newLabel))) setDialog(null); }}>
            <label htmlFor="rename-input" className="text-sm font-medium">Nomor meja</label>
            <input id="rename-input" value={newLabel} onChange={(e) => setNewLabel(e.target.value)} maxLength={10} autoFocus
              className="mt-1.5 h-12 w-full rounded-xl border border-line bg-cream px-4 text-base outline-none focus:border-accent" />
            <p className="mt-2 text-[13px] text-muted">QR di stiker tetap berlaku, hanya nomor di tampilan dan stiker baru yang berubah. Cetak ulang stikernya.</p>
          </form>
        </Sheet>
      )}
      {dialog?.kind === "token" && (
        <Sheet title={`Ganti QR Meja ${dialog.table.tableNumber}?`} onClose={() => setDialog(null)} footer={
          <div className="flex gap-3">
            <button type="button" onClick={() => setDialog(null)} className="h-12 flex-1 rounded-xl border border-line bg-card text-[15px] font-medium">Batal</button>
            <button type="button" disabled={busy} onClick={async () => { if (await go(api.newTableToken(dialog.table.id))) setDialog(null); }} className="h-12 flex-1 rounded-xl bg-accent text-[15px] font-semibold text-card disabled:bg-faint">Ya, ganti QR</button>
          </div>}>
          <p className="text-[15px]">Stiker lama di meja ini <strong>langsung tidak berfungsi</strong>. Cetak dan tempel stiker yang baru.</p>
          <p className="mt-2 text-sm text-muted">Gunakan ini jika QR meja tersebar atau disalahgunakan.</p>
        </Sheet>
      )}
      {dialog?.kind === "delete" && (
        <Sheet title={`Hapus Meja ${dialog.table.tableNumber}?`} onClose={() => setDialog(null)} footer={
          <div className="flex gap-3">
            <button type="button" onClick={() => setDialog(null)} className="h-12 flex-1 rounded-xl border border-line bg-card text-[15px] font-medium">Batal</button>
            <button type="button" disabled={busy} onClick={async () => { await go(api.removeTable(dialog.table.id)); setDialog(null); }} className="h-12 flex-1 rounded-xl bg-accent text-[15px] font-semibold text-card disabled:bg-faint">Ya, hapus</button>
          </div>}>
          <p className="text-[15px]">Meja dan QR-nya akan dihapus.</p>
          <p className="mt-2 text-sm text-muted">Meja yang sudah punya riwayat pesanan tidak bisa dihapus. Nonaktifkan saja.</p>
        </Sheet>
      )}
    </div>
  );
}

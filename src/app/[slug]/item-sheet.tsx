"use client";

import { useEffect, useRef, useState } from "react";
import type { MenuItem, MenuOptionGroup } from "@/lib/menu";
import { MAX_NOTE, MAX_QTY, buildLine, defaultSelection, missingRequired, toggleOption, unitPrice, type CartLine, type Selection } from "@/lib/cart";
import { formatRupiah } from "@/lib/format";
import { CategoryIcon } from "@/components/category-icon";
import { CloseIcon, MinusIcon, PlusIcon } from "@/components/icons";

const FOCUSABLE = "button:not([disabled]), input:not([disabled]), textarea:not([disabled])";

export function ItemSheet({ item, categoryName, onClose, onAdd }: {
  item: MenuItem; categoryName: string; onClose: () => void; onAdd: (line: CartLine) => void;
}) {
  const [sel, setSel] = useState<Selection>(() => defaultSelection(item));
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState("");
  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);
  const dragStart = useRef(0);
  const sheetRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => { onCloseRef.current = onClose; });

  // fokus masuk ke sheet, kunci scroll halaman, Esc menutup, Tab tidak keluar dari sheet
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") { onCloseRef.current(); return; }
      if (e.key !== "Tab") return;
      const els = sheetRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE);
      if (!els || els.length === 0) return;
      const first = els[0], last = els[els.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, []);

  const unit = unitPrice(item, sel);
  const missing = missingRequired(item, sel);
  const canAdd = missing.length === 0;

  return (
    <div className="fixed inset-0 z-50" role="presentation">
      <div className="animate-fade absolute inset-0 bg-ink/50" onClick={onClose} aria-hidden />
      <div
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="sheet-title"
        className="animate-sheet absolute inset-x-0 bottom-0 mx-auto flex max-h-[92dvh] w-full max-w-[440px] flex-col overflow-hidden rounded-t-3xl border-t border-line bg-card shadow-[0_-8px_30px_rgba(43,29,20,0.18)]"
        style={{ transform: dragY ? `translateY(${dragY}px)` : undefined, transition: dragging ? "none" : "transform 0.2s ease-out" }}
      >
        {/* area tarik untuk menutup */}
        <div
          className="relative flex shrink-0 touch-none items-center justify-between px-4 pb-2 pt-3"
          onPointerDown={(e) => { dragStart.current = e.clientY; setDragging(true); e.currentTarget.setPointerCapture(e.pointerId); }}
          onPointerMove={(e) => { if (dragging) setDragY(Math.max(0, e.clientY - dragStart.current)); }}
          onPointerUp={() => { setDragging(false); if (dragY > 100) onClose(); else setDragY(0); }}
          onPointerCancel={() => { setDragging(false); setDragY(0); }}
        >
          <span className="h-9 w-9" aria-hidden />
          <span className="h-1 w-10 rounded-full bg-line" aria-hidden />
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            onPointerDown={(e) => e.stopPropagation()}
            aria-label="Tutup detail menu"
            className="-mr-1 flex h-9 w-9 items-center justify-center rounded-full text-muted hover:bg-cream hover:text-ink"
          >
            <CloseIcon className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto overscroll-contain px-4 pb-6">
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[14px] border border-line bg-tile">
            {item.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={item.imageUrl} alt={item.name} className="h-full w-full object-cover" />
            ) : (
              <span className="flex h-full w-full items-center justify-center text-muted/50">
                <CategoryIcon categoryName={categoryName} className="h-14 w-14" />
              </span>
            )}
            {item.badge && (
              <span className="absolute left-3 top-3 rounded-full border border-line bg-card/90 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-accent">
                {item.badge}
              </span>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-start justify-between gap-3">
              <h2 id="sheet-title" className="font-serif text-[22px] font-semibold leading-tight">{item.name}</h2>
              <span className="shrink-0 pt-0.5 text-[17px] font-semibold tabular-nums text-accent">{formatRupiah(item.price)}</span>
            </div>
            {item.description && <p className="text-sm leading-relaxed text-muted">{item.description}</p>}
          </div>

          {item.optionGroups.length > 0 && <hr className="border-line" />}

          {item.optionGroups.map((g) => (
            <OptionGroup key={g.id} group={g} selected={sel[g.id] ?? []} onToggle={(optionId) => setSel((s) => toggleOption(item, s, g.id, optionId))} />
          ))}

          <div className="space-y-1.5">
            <label htmlFor="barista-note" className="block text-xs font-medium">
              Catatan untuk barista <span className="font-normal text-muted">(opsional)</span>
            </label>
            <textarea
              id="barista-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={MAX_NOTE}
              rows={2}
              placeholder="Contoh: es sedikit, pisah gula aren..."
              className="w-full resize-none rounded-xl border border-line bg-cream p-3 text-base outline-none placeholder:text-muted/70 focus:border-accent"
            />
          </div>
        </div>

        <footer className="flex shrink-0 items-center gap-3.5 border-t border-line bg-card px-4 pb-[max(0.875rem,env(safe-area-inset-bottom))] pt-3.5">
          <div className="flex items-center gap-2" role="group" aria-label="Jumlah pesanan">
            <button type="button" aria-label="Kurangi jumlah" disabled={qty <= 1} onClick={() => setQty((q) => Math.max(1, q - 1))}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-line text-muted enabled:active:scale-95 disabled:opacity-40">
              <MinusIcon className="h-4 w-4" />
            </button>
            <span className="w-6 text-center text-base font-semibold tabular-nums" aria-live="polite">{qty}</span>
            <button type="button" aria-label="Tambah jumlah" disabled={qty >= MAX_QTY} onClick={() => setQty((q) => Math.min(MAX_QTY, q + 1))}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-line enabled:active:scale-95 disabled:opacity-40">
              <PlusIcon className="h-4 w-4" />
            </button>
          </div>
          <button
            type="button"
            disabled={!canAdd}
            onClick={() => onAdd(buildLine(item, sel, qty, note))}
            className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-accent text-[15px] font-semibold text-card shadow-md enabled:active:scale-[0.99] disabled:bg-faint"
          >
            {canAdd ? (<><span>Tambah</span><span className="h-1 w-1 rounded-full bg-card/60" aria-hidden /><span className="tabular-nums">{formatRupiah(unit * qty)}</span></>) : (<span>Pilih {missing[0]} dulu</span>)}
          </button>
        </footer>
      </div>
    </div>
  );
}

function OptionGroup({ group, selected, onToggle }: { group: MenuOptionGroup; selected: string[]; onToggle: (optionId: string) => void }) {
  const single = group.maxSelect === 1;
  const segmented = single && group.options.length >= 2 && group.options.length <= 4;
  const full = !single && selected.length >= group.maxSelect;
  const hint = single ? "Pilih 1" : group.maxSelect >= group.options.length ? "Bisa pilih lebih dari satu" : `Pilih hingga ${group.maxSelect}`;
  const labelId = `og-${group.id}`;

  return (
    <section aria-labelledby={labelId} className="space-y-2.5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <h3 id={labelId} className="font-serif text-[15px] font-semibold">{group.name}</h3>
          {group.isRequired && <span className="rounded-full bg-accent/10 px-2 py-0.5 text-[11px] font-semibold text-accent">(Wajib)</span>}
        </div>
        <span className="text-xs text-muted">{hint}</span>
      </div>

      {segmented ? (
        <div role="radiogroup" aria-labelledby={labelId} className="grid rounded-xl border border-line bg-cream p-1" style={{ gridTemplateColumns: `repeat(${group.options.length}, 1fr)` }}>
          {group.options.map((o) => {
            const on = selected.includes(o.id);
            return (
              <button key={o.id} type="button" role="radio" aria-checked={on} onClick={() => onToggle(o.id)}
                className={"rounded-lg py-2 text-center text-[13px] transition-colors " + (on ? "bg-card font-semibold shadow-sm" : "font-medium text-muted")}>
                {o.name}{o.extraPrice > 0 && <span className="ml-1 text-[11px] text-accent">+{formatRupiah(o.extraPrice).slice(3)}</span>}
              </button>
            );
          })}
        </div>
      ) : (
        <div className="space-y-2" role={single ? "radiogroup" : "group"} aria-labelledby={labelId}>
          {group.options.map((o) => {
            const on = selected.includes(o.id);
            const blocked = !single && full && !on;
            return (
              <label key={o.id} className={"flex items-center justify-between rounded-xl border border-line bg-card p-3 " + (blocked ? "opacity-50" : "cursor-pointer")}>
                <span className="flex items-center gap-3">
                  <input type={single ? "radio" : "checkbox"} name={group.id} checked={on} disabled={blocked} onChange={() => onToggle(o.id)} className="h-5 w-5 accent-accent" />
                  <span className="text-sm font-medium">{o.name}</span>
                </span>
                {o.extraPrice > 0 && <span className={"text-xs font-semibold tabular-nums " + (on ? "text-accent" : "text-muted")}>+{formatRupiah(o.extraPrice)}</span>}
              </label>
            );
          })}
        </div>
      )}
    </section>
  );
}

"use client";

import { useEffect, useId, useRef } from "react";
import { CloseIcon } from "./icons";

const FOCUSABLE = "button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), a[href]";

// Dialog bawah umum (bottom sheet): fokus terkunci di dalam, Esc/klik latar menutup, scroll halaman dikunci.
export function Sheet({ title, onClose, children, footer }: { title: string; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode }) {
  const titleId = useId();
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => { onCloseRef.current = onClose; });

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") { e.stopPropagation(); onCloseRef.current(); return; }
      if (e.key !== "Tab") return;
      const els = ref.current?.querySelectorAll<HTMLElement>(FOCUSABLE);
      if (!els || els.length === 0) return;
      const first = els[0], last = els[els.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = overflow; previous?.focus?.(); };
  }, []);

  return (
    <div className="fixed inset-0 z-50" role="presentation">
      <div className="animate-fade absolute inset-0 bg-ink/50" onClick={onClose} aria-hidden />
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={titleId}
        className="animate-sheet absolute inset-x-0 bottom-0 mx-auto flex max-h-[92dvh] w-full max-w-[520px] flex-col overflow-hidden rounded-t-3xl border-t border-line bg-card shadow-[0_-8px_30px_rgba(43,29,20,0.18)] md:bottom-auto md:top-1/2 md:-translate-y-1/2 md:rounded-3xl md:border">
        <div className="flex shrink-0 items-center justify-between px-5 pb-2 pt-4">
          <h2 id={titleId} className="font-serif text-xl font-semibold">{title}</h2>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Tutup" className="-mr-2 flex h-9 w-9 items-center justify-center rounded-full text-muted hover:bg-cream hover:text-ink">
            <CloseIcon className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 pb-5">{children}</div>
        {footer && <div className="shrink-0 border-t border-line bg-card px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3.5">{footer}</div>}
      </div>
    </div>
  );
}

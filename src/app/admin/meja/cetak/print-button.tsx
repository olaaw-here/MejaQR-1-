"use client";

import { PrinterIcon } from "@/components/icons";

export function PrintButton({ disabled }: { disabled?: boolean }) {
  return (
    <button type="button" disabled={disabled} onClick={() => window.print()}
      className="inline-flex h-10 items-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-card disabled:bg-faint">
      <PrinterIcon className="h-4 w-4" />Cetak / Simpan PDF
    </button>
  );
}

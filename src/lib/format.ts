// Format rupiah tanpa bergantung pada ICU/locale (hasil sama di server & browser)
export const formatRupiah = (n: number) => "Rp " + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");

// Jam dalam zona waktu kafe, format "15.42". Dipakai server & browser (string identik, tanpa mismatch hydration).
export function fmtClock(d: Date | number | null | undefined, tz: string): string | null {
  if (d === null || d === undefined) return null;
  return new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: tz }).format(d).replace(":", ".");
}

import QRCode from "qrcode";

// ---------- Alamat yang dimasukkan ke QR ----------
export function buildMenuUrl(base: string, slug: string, token: string): string {
  return `${base.replace(/\/+$/, "")}/${encodeURIComponent(slug)}?t=${encodeURIComponent(token)}`;
}

// Alamat lokal/jaringan privat tidak bisa dibuka pelanggan: peringatkan sebelum QR dicetak
export function isLocalBase(base: string): boolean {
  try {
    const h = new URL(base).hostname;
    return h === "localhost" || h === "127.0.0.1" || h === "[::1]" || h.endsWith(".local") ||
      /^10\./.test(h) || /^192\.168\./.test(h) || /^172\.(1[6-9]|2\d|3[01])\./.test(h);
  } catch { return true; }
}

const HOST_RE = /^[a-z0-9]([a-z0-9.-]*[a-z0-9])?(:\d{1,5})?$/i;

// APP_BASE_URL (jika diisi) selalu menang; kalau tidak, ambil dari header permintaan dan validasi bentuknya.
export function resolveBaseUrl(p: { env?: string | null; host?: string | null; forwardedHost?: string | null; forwardedProto?: string | null }): string {
  if (p.env) {
    try { const u = new URL(p.env); if (u.protocol === "https:" || u.protocol === "http:") return u.origin; } catch { /* abaikan */ }
  }
  const host = (p.forwardedHost ?? p.host ?? "").split(",")[0].trim();
  if (!HOST_RE.test(host)) return "http://localhost:3000";
  const local = host.startsWith("localhost") || host.startsWith("127.");
  const proto = p.forwardedProto === "http" || p.forwardedProto === "https" ? p.forwardedProto : local ? "http" : "https";
  return `${proto}://${host}`;
}

// ---------- Matriks & gambar QR (dipakai server dan browser, tanpa HTML mentah) ----------
export const QUIET_ZONE = 4; // modul kosong di sekeliling (standar QR)

export function qrGrid(text: string): boolean[][] {
  const qr = QRCode.create(text, { errorCorrectionLevel: "M" });
  const n = qr.modules.size;
  return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => !!qr.modules.get(r, c)));
}

export function qrPath(grid: boolean[][]): { size: number; d: string } {
  let d = "";
  grid.forEach((row, r) => row.forEach((on, c) => { if (on) d += `M${c + QUIET_ZONE} ${r + QUIET_ZONE}h1v1h-1z`; }));
  return { size: grid.length + QUIET_ZONE * 2, d };
}

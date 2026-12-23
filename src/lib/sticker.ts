import { qrGrid, QUIET_ZONE } from "./qr";

// Hanya di browser: menggambar stiker meja (nama kafe, nomor meja, QR) lalu mengunduhnya sebagai PNG.
export function stickerFileName(label: string) {
  return `meja-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "qr"}.png`;
}

export function downloadSticker(p: { url: string; cafeName: string; label: string }) {
  const W = 1000, H = 1400;
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas tidak didukung");
  ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = "center"; ctx.fillStyle = "#2b1d14";
  ctx.font = '600 72px Georgia, "Times New Roman", serif';
  ctx.fillText(p.cafeName, W / 2, 150, W - 120);
  ctx.font = '600 150px Georgia, "Times New Roman", serif';
  ctx.fillText(`Meja ${p.label}`, W / 2, 330, W - 120);

  const grid = qrGrid(p.url), cells = grid.length + QUIET_ZONE * 2;
  const scale = Math.floor(760 / cells), qrSize = cells * scale, x0 = (W - qrSize) / 2, y0 = 400;
  ctx.fillStyle = "#ffffff"; ctx.fillRect(x0, y0, qrSize, qrSize);
  ctx.fillStyle = "#000000";
  grid.forEach((row, r) => row.forEach((on, c) => { if (on) ctx.fillRect(x0 + (c + QUIET_ZONE) * scale, y0 + (r + QUIET_ZONE) * scale, scale, scale); }));

  ctx.fillStyle = "#2b1d14"; ctx.font = '500 48px system-ui, "Segoe UI", sans-serif';
  ctx.fillText("Scan untuk melihat menu", W / 2, y0 + qrSize + 100);
  ctx.fillText("dan pesan dari meja ini", W / 2, y0 + qrSize + 164);

  canvas.toBlob((blob) => {
    if (!blob) return;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = stickerFileName(p.label);
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }, "image/png");
}

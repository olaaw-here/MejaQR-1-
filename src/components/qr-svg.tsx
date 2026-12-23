import { qrGrid, qrPath } from "@/lib/qr";

// QR sebagai SVG murni (tanpa HTML mentah). Tanpa hook, jadi bisa dipakai di server maupun browser.
export function QrSvg({ url, label, className }: { url: string; label: string; className?: string }) {
  const { size, d } = qrPath(qrGrid(url));
  return (
    <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label} className={className} shapeRendering="crispEdges">
      <rect width={size} height={size} fill="#ffffff" />
      <path d={d} fill="#000000" />
    </svg>
  );
}

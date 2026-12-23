import { Suspense } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import Link from "next/link";
import { query, type RowDataPacket } from "@/lib/db";
import { listTables } from "@/lib/admin-tables";
import { isUuid } from "@/lib/menu-validate";
import { buildMenuUrl, isLocalBase, resolveBaseUrl } from "@/lib/qr";
import { requireStaff } from "@/lib/session";
import { QrSvg } from "@/components/qr-svg";
import { PrintButton } from "./print-button";

type Props = { searchParams: Promise<{ id?: string | string[] }> };

export default function PrintPage(props: Props) {
  return (
    <Suspense fallback={null}>
      <PrintLoader {...props} />
    </Suspense>
  );
}

async function PrintLoader({ searchParams }: Props) {
  await connection();
  const user = await requireStaff();
  if (user.role !== "owner") redirect("/admin/pesanan");
  const sp = await searchParams;
  const only = typeof sp.id === "string" && isUuid(sp.id) ? sp.id : null;
  const h = await headers();
  const base = resolveBaseUrl({ env: process.env.APP_BASE_URL, host: h.get("host"), forwardedHost: h.get("x-forwarded-host"), forwardedProto: h.get("x-forwarded-proto") });
  const [cafe] = await query<RowDataPacket>("SELECT name, slug FROM cafes WHERE id = ?", [user.cafeId]);
  const tables = (await listTables(user.cafeId)).filter((t) => t.isActive && (!only || t.id === only));

  return (
    <div className="min-h-dvh bg-white">
      <div className="no-print sticky top-0 z-10 border-b border-line bg-cream px-4 py-3">
        <div className="mx-auto flex max-w-[230mm] flex-wrap items-center justify-between gap-3">
          <Link href="/admin/meja" className="text-sm font-medium">← Kembali ke Meja &amp; QR</Link>
          <div className="flex items-center gap-3">
            <span className="text-sm text-muted">{tables.length} stiker · 4 per lembar A4</span>
            <PrintButton disabled={tables.length === 0} />
          </div>
        </div>
        {isLocalBase(base) && (
          <p role="alert" className="mx-auto mt-2 max-w-[230mm] rounded-lg border border-accent bg-card px-3 py-2 text-[13px] text-accent">
            QR ini mengarah ke <strong>{base}</strong> yang hanya bisa dibuka di jaringan ini. Jangan dicetak untuk pelanggan sebelum aplikasi di-deploy.
          </p>
        )}
        <p className="mx-auto mt-2 max-w-[230mm] text-xs text-muted">Di jendela cetak, pilih &ldquo;Simpan sebagai PDF&rdquo; jika ingin berkas PDF. Matikan opsi header dan footer, skala 100%.</p>
      </div>

      {tables.length === 0 ? (
        <p className="p-10 text-center text-sm text-muted">Tidak ada meja aktif untuk dicetak.</p>
      ) : (
        <div className="mx-auto grid max-w-[190mm] grid-cols-2 gap-[6mm] p-4 print:p-0">
          {tables.map((t) => (
            <section key={t.id} className="flex h-[132mm] break-inside-avoid flex-col items-center justify-between border border-dashed border-neutral-400 p-[6mm] text-center text-black">
              <p className="font-serif text-[7mm] font-semibold leading-tight">{cafe.name}</p>
              <p className="font-serif text-[16mm] font-semibold leading-none">Meja {t.tableNumber}</p>
              <QrSvg url={buildMenuUrl(base, cafe.slug, t.qrToken)} label={`QR Meja ${t.tableNumber}`} className="h-[72mm] w-[72mm]" />
              <p className="text-[4.2mm] leading-snug">Scan untuk melihat menu<br />dan pesan dari meja ini</p>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

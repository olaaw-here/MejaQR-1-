import { Suspense } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { query, type RowDataPacket } from "@/lib/db";
import { listTables } from "@/lib/admin-tables";
import { resolveBaseUrl } from "@/lib/qr";
import { requireStaff } from "@/lib/session";
import { TablesManager } from "./tables-manager";

export default function TablesPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh animate-pulse bg-cream" aria-hidden />}>
      <TablesLoader />
    </Suspense>
  );
}

async function TablesLoader() {
  await connection();
  const user = await requireStaff();
  if (user.role !== "owner") redirect("/admin/pesanan"); // pengelolaan meja khusus pemilik
  const h = await headers();
  const baseUrl = resolveBaseUrl({ env: process.env.APP_BASE_URL, host: h.get("host"), forwardedHost: h.get("x-forwarded-host"), forwardedProto: h.get("x-forwarded-proto") });
  const [cafe] = await query<RowDataPacket>("SELECT name, slug FROM cafes WHERE id = ?", [user.cafeId]);
  return <TablesManager cafeName={cafe.name} slug={cafe.slug} userName={user.name} baseUrl={baseUrl} initial={await listTables(user.cafeId)} />;
}

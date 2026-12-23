import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getOrderSnapshot } from "@/lib/orders";
import { StatusView } from "./status-view";

type Props = {
  params: Promise<{ slug: string; orderId: string }>;
  searchParams: Promise<{ t?: string | string[] }>;
};

// Tiket digital: /{slug}/status/{id-pesanan}. ID pesanan berupa UUID acak (tidak bisa ditebak).
export default function StatusPage(props: Props) {
  return (
    <Suspense fallback={<div className="mx-auto min-h-dvh w-full max-w-[440px] animate-pulse md:border-x md:border-line" aria-hidden><div className="h-14 border-b border-line" /></div>}>
      <StatusLoader {...props} />
    </Suspense>
  );
}

async function StatusLoader({ params, searchParams }: Props) {
  await connection();
  const { slug, orderId } = await params;
  const sp = await searchParams;
  const snapshot = await getOrderSnapshot(orderId);
  if (!snapshot || snapshot.cafeSlug !== slug) notFound();
  // token meja hanya dipakai untuk tautan kembali ke menu
  const token = typeof sp.t === "string" && sp.t.length <= 64 ? sp.t : null;
  return <StatusView snapshot={snapshot} token={token} />;
}

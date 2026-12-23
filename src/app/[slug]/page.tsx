import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getMenuBySlug } from "@/lib/menu";
import { getTableByToken } from "@/lib/orders";
import { CartProvider } from "./cart-context";
import { MenuView } from "./menu-view";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ t?: string | string[] }>;
};

// Alamat dari QR: /{slug-kafe}?t={token-meja}
export default function MenuPage(props: Props) {
  // Next 16 (cacheComponents): data runtime (params, searchParams, database) dibungkus Suspense.
  return (
    <Suspense fallback={<MenuSkeleton />}>
      <MenuLoader {...props} />
    </Suspense>
  );
}

async function MenuLoader({ params, searchParams }: Props) {
  await connection(); // database dibaca saat request, bukan saat prerender build
  const { slug } = await params;
  const sp = await searchParams;
  const menu = await getMenuBySlug(slug);
  if (!menu) notFound();

  // Token valid -> tampil "Meja 07". Token kosong/salah -> tetap bisa melihat menu, tanpa lencana meja.
  const token = typeof sp.t === "string" ? sp.t : undefined;
  const table = token ? await getTableByToken(slug, token) : null;

  return (
    <CartProvider slug={slug}>
      <MenuView menu={menu} tableNumber={table?.tableNumber ?? null} token={table ? token! : null} />
    </CartProvider>
  );
}

function MenuSkeleton() {
  return (
    <div className="mx-auto min-h-dvh w-full max-w-[440px] animate-pulse md:border-x md:border-line" aria-hidden>
      <div className="h-14 border-b border-line" />
      <div className="space-y-5 px-4 pt-4">
        <div className="h-11 rounded-xl bg-card" />
        <div className="flex gap-2">
          {[64, 56, 84, 96].map((w) => <div key={w} className="h-8 rounded-full bg-card" style={{ width: w }} />)}
        </div>
        {[0, 1, 2, 3].map((i) => <div key={i} className="h-[116px] rounded-xl border border-line bg-card" />)}
      </div>
    </div>
  );
}

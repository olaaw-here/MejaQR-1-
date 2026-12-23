import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getMenuBySlug } from "@/lib/menu";
import { getTableByToken } from "@/lib/orders";
import { buildCatalog } from "@/lib/cart";
import { CartProvider } from "../cart-context";
import { OrderView } from "./order-view";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ t?: string | string[] }>;
};

export default function OrderPage(props: Props) {
  return (
    <Suspense fallback={<div className="mx-auto min-h-dvh w-full max-w-[440px] animate-pulse md:border-x md:border-line" aria-hidden><div className="h-14 border-b border-line" /></div>}>
      <OrderLoader {...props} />
    </Suspense>
  );
}

async function OrderLoader({ params, searchParams }: Props) {
  await connection();
  const { slug } = await params;
  const sp = await searchParams;
  const menu = await getMenuBySlug(slug);
  if (!menu) notFound();

  const token = typeof sp.t === "string" ? sp.t : undefined;
  const table = token ? await getTableByToken(slug, token) : null;

  return (
    <CartProvider slug={slug}>
      <OrderView
        slug={slug}
        cafeName={menu.cafe.name}
        logoUrl={menu.cafe.logoUrl}
        tableNumber={table?.tableNumber ?? null}
        token={table ? token! : null}
        catalog={buildCatalog(menu)}
      />
    </CartProvider>
  );
}

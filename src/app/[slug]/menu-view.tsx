"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import type { CafeMenu, MenuItem } from "@/lib/menu";
import { filterMenu } from "@/lib/menu-filter";
import { formatRupiah } from "@/lib/format";
import { buildLine } from "@/lib/cart";
import Link from "next/link";
import { ArrowRightIcon, PlusIcon, SearchIcon } from "@/components/icons";
import { CafeHeader } from "@/components/cafe-header";
import { CategoryIcon } from "@/components/category-icon";
import { pickRecentOrder } from "@/lib/recent-order";
import { useCart } from "./cart-context";
import { ItemSheet } from "./item-sheet";

// membaca daftar pesanan di perangkat (aman untuk SSR: di server hasilnya kosong)
function subscribeStorage(cb: () => void) { window.addEventListener("storage", cb); return () => window.removeEventListener("storage", cb); }

export function MenuView({ menu, tableNumber, token }: { menu: CafeMenu; tableNumber: string | null; token: string | null }) {
  const [categoryId, setCategoryId] = useState<string>("all");
  const [query, setQuery] = useState("");
  const cart = useCart();
  // pesanan terakhir (<3 jam) dari perangkat; getSnapshot mengembalikan string agar stabil antar render
  const recentRaw = useSyncExternalStore(
    subscribeStorage,
    () => {
      try {
        const r = pickRecentOrder(localStorage.getItem(`mejaqr-orders:${menu.cafe.slug}`), Date.now());
        return r ? JSON.stringify(r) : "";
      } catch { return ""; }
    },
    () => "",
  );
  const recent = useMemo(() => (recentRaw ? (JSON.parse(recentRaw) as { id: string; code: string }) : null), [recentRaw]);
  const [selected, setSelected] = useState<{ item: MenuItem; categoryName: string } | null>(null);

  const visible = useMemo(() => filterMenu(menu.categories, categoryId, query), [menu.categories, categoryId, query]);

  // Menu tanpa opsi langsung masuk keranjang; menu dengan opsi (gula, suhu, dll.) membuka detail.
  function quickAdd(item: MenuItem, categoryName: string) {
    if (item.optionGroups.length > 0) setSelected({ item, categoryName });
    else cart.add(buildLine(item, {}, 1, ""));
  }

  return (
    <div className="mx-auto min-h-dvh w-full max-w-[440px] bg-cream md:border-x md:border-line">
      {/* Header + pencarian + chip kategori menempel di atas */}
      <div className="sticky top-0 z-30 border-b border-line bg-cream pt-[env(safe-area-inset-top)]">
        <CafeHeader name={menu.cafe.name} logoUrl={menu.cafe.logoUrl} tableNumber={tableNumber} />

        <div className="px-4 pb-2">
          <label className="relative block">
            <span className="sr-only">Cari menu</span>
            <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari menu..."
              enterKeyHint="search"
              autoComplete="off"
              className="h-11 w-full rounded-xl border border-line bg-card pl-10 pr-4 text-base outline-none placeholder:text-muted focus:border-accent"
            />
          </label>
        </div>

        <nav aria-label="Kategori menu" className="no-scrollbar flex gap-2 overflow-x-auto px-4 pb-3">
          {[{ id: "all", name: "Semua" }, ...menu.categories.map((c) => ({ id: c.id, name: c.name }))].map((c) => {
            const active = categoryId === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategoryId(c.id)}
                aria-pressed={active}
                className={
                  "h-9 shrink-0 rounded-full px-4 text-[13px] font-medium transition-colors " +
                  (active ? "bg-accent text-card" : "border border-line bg-card text-muted")
                }
              >
                {c.name}
              </button>
            );
          })}
        </nav>
      </div>

      {recent && (
        <Link
          href={`/${menu.cafe.slug}/status/${recent.id}${token ? `?t=${encodeURIComponent(token)}` : ""}`}
          className="mx-4 mt-3 flex items-center justify-between rounded-xl border border-line bg-tile px-3.5 py-2.5 text-[13px]"
        >
          <span>Pesanan <strong className="font-semibold">{recent.code}</strong> · lihat status</span>
          <ArrowRightIcon className="h-4 w-4 text-accent" />
        </Link>
      )}

      <main className={"space-y-6 px-4 pt-4 " + (cart.count > 0 ? "pb-32" : "pb-10")}>
        {visible.length === 0 ? (
          <div className="py-16 text-center">
            <p className="font-serif text-lg font-semibold">Belum ada menu yang cocok</p>
            <p className="mt-1 text-sm text-muted">Coba kata lain atau pilih kategori.</p>
            {query && (
              <button type="button" onClick={() => setQuery("")} className="mt-3 text-sm font-medium text-accent underline underline-offset-4">
                Hapus pencarian
              </button>
            )}
          </div>
        ) : (
          visible.map((cat) => (
            <section key={cat.id} aria-labelledby={`cat-${cat.id}`}>
              <div className="flex items-center justify-between border-b border-line pb-1.5">
                <h2 id={`cat-${cat.id}`} className="text-xs font-semibold uppercase tracking-widest text-muted">{cat.name}</h2>
                <span className="text-xs text-muted">{cat.items.length} menu</span>
              </div>
              <ul className="mt-3 space-y-3">
                {cat.items.map((item) => (
                  <MenuCard
                    key={item.id}
                    item={item}
                    categoryName={cat.name}
                    onOpen={() => setSelected({ item, categoryName: cat.name })}
                    onAdd={() => quickAdd(item, cat.name)}
                  />
                ))}
              </ul>
            </section>
          ))
        )}
      </main>

      {selected && (
        <ItemSheet
          key={selected.item.id}
          item={selected.item}
          categoryName={selected.categoryName}
          onClose={() => setSelected(null)}
          onAdd={(line) => { cart.add(line); setSelected(null); }}
        />
      )}

      {cart.count > 0 && (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <div className="pointer-events-auto mx-auto flex max-w-[408px] items-center justify-between rounded-2xl bg-ink px-4 py-3 shadow-lg">
            <div className="flex items-center gap-3 text-cream">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent text-[13px] font-semibold text-card tabular-nums">{cart.count}</span>
              <span className="text-sm font-medium tabular-nums">{cart.count} item · {formatRupiah(cart.total)}</span>
            </div>
            <Link
              href={`/${menu.cafe.slug}/pesanan${token ? `?t=${encodeURIComponent(token)}` : ""}`}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-accent px-3.5 text-[13px] font-medium text-card active:opacity-80"
            >
              Lihat Pesanan <ArrowRightIcon className="h-[15px] w-[15px]" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

function MenuCard({ item, categoryName, onOpen, onAdd }: { item: MenuItem; categoryName: string; onOpen: () => void; onAdd: () => void }) {
  const sold = !item.isAvailable;
  return (
    <li className={"relative flex items-center justify-between gap-3 rounded-xl border border-line bg-card p-3.5 " + (sold ? "opacity-60" : "")}>
      <div className="flex min-w-0 flex-1 flex-col gap-1 pr-1">
        <div className="flex items-center gap-2">
          <h3 className={"min-w-0 truncate font-serif text-[17px] font-semibold leading-snug " + (sold ? "text-faint line-through" : "")}>
            {sold ? (
              item.name
            ) : (
              // seluruh kartu bisa diketuk (stretched button); tombol + berada di atasnya
              <button type="button" onClick={onOpen} aria-label={`Lihat detail ${item.name}`} className="max-w-full truncate text-left after:absolute after:inset-0 after:rounded-xl">
                {item.name}
              </button>
            )}
          </h3>
          {sold ? (
            <span className="shrink-0 rounded border border-faint px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-faint">Habis</span>
          ) : item.badge ? (
            <span className="shrink-0 rounded border border-accent px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-accent">{item.badge}</span>
          ) : null}
        </div>
        {item.description && <p className={"line-clamp-1 text-[13px] " + (sold ? "text-faint" : "text-muted")}>{item.description}</p>}
        <span className={"mt-1 text-sm font-semibold tabular-nums " + (sold ? "text-faint" : "")}>{formatRupiah(item.price)}</span>
      </div>

      <div className="relative h-[88px] w-[88px] shrink-0">
        <div className={sold ? "grayscale" : ""}>
          {item.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={item.imageUrl} alt="" loading="lazy" className="h-[88px] w-[88px] rounded-xl object-cover" />
          ) : (
            <span className="flex h-[88px] w-[88px] items-center justify-center rounded-xl bg-tile text-muted/60">
              <CategoryIcon categoryName={categoryName} className="h-7 w-7" />
            </span>
          )}
        </div>
        {!sold && (
          <button
            type="button"
            onClick={onAdd}
            aria-label={`Tambah ${item.name}`}
            className="absolute -bottom-1.5 -right-1.5 z-10 flex h-8 w-8 items-center justify-center rounded-full border-2 border-card bg-accent text-card shadow-sm transition-transform active:scale-90"
          >
            <PlusIcon className="h-4 w-4" />
          </button>
        )}
      </div>
    </li>
  );
}

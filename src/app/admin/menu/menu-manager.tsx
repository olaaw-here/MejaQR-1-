"use client";

import { useMemo, useState } from "react";
import type { AdminCategory, AdminItem, AdminMenuData } from "@/lib/admin-menu";
import { validateItem } from "@/lib/menu-validate";
import { formatRupiah } from "@/lib/format";
import { AdminNav, LogoutButton } from "@/components/admin-chrome";
import { CategoryIcon } from "@/components/category-icon";
import { Sheet } from "@/components/sheet";
import { ArrowDownIcon, ArrowUpIcon, DotsVerticalIcon, PencilIcon, PlusIcon, SearchIcon, TrashIcon } from "@/components/icons";
import * as real from "./actions";
import type { MenuResult } from "@/lib/admin-menu-run";

export type MenuApi = {
  toggleItem: (id: string, available: boolean) => Promise<MenuResult>;
  saveItem: typeof real.saveItem; removeItem: typeof real.removeItem;
  saveCategory: typeof real.saveCategory; toggleCategory: typeof real.toggleCategory;
  moveCategory: typeof real.moveCategory; removeCategory: typeof real.removeCategory;
};
const realApi: MenuApi = { toggleItem: real.toggleItem, saveItem: real.saveItem, removeItem: real.removeItem, saveCategory: real.saveCategory, toggleCategory: real.toggleCategory, moveCategory: real.moveCategory, removeCategory: real.removeCategory };

const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").trim();

export function MenuManager({ cafeName, userName, canEdit, initial, api = realApi }: {
  cafeName: string; userName: string; canEdit: boolean; initial: AdminMenuData; api?: MenuApi;
}) {
  const [data, setData] = useState<AdminMenuData>(initial);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<string>("all");
  const [notice, setNotice] = useState<string | null>(null);
  const [form, setForm] = useState<{ item: AdminItem | null } | null>(null);
  const [menuOpen, setMenuOpen] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<AdminItem | null>(null);
  const [catSheet, setCatSheet] = useState(false);

  const catName = useMemo(() => new Map(data.categories.map((c) => [c.id, c.name])), [data.categories]);
  const active = data.items.filter((i) => i.isAvailable).length;
  const visible = useMemo(() => {
    const q = norm(query);
    return data.items.filter((i) => (filter === "all" || i.categoryId === filter) &&
      (!q || norm(i.name).includes(q) || norm(catName.get(i.categoryId) ?? "").includes(q)));
  }, [data.items, filter, query, catName]);

  function apply(res: MenuResult): boolean {
    if (res.ok) { setData(res.data); setNotice(null); if (filter !== "all" && !res.data.categories.some((c) => c.id === filter)) setFilter("all"); return true; }
    setNotice(res.message); return false;
  }

  // Tombol Tersedia/Habis berubah seketika; dikembalikan bila server menolak
  async function toggle(item: AdminItem) {
    const next = !item.isAvailable;
    setData((d) => ({ ...d, items: d.items.map((i) => (i.id === item.id ? { ...i, isAvailable: next } : i)) }));
    try {
      const res = await api.toggleItem(item.id, next);
      if (!apply(res)) setData((d) => ({ ...d, items: d.items.map((i) => (i.id === item.id ? { ...i, isAvailable: !next } : i)) }));
    } catch {
      setData((d) => ({ ...d, items: d.items.map((i) => (i.id === item.id ? { ...i, isAvailable: !next } : i)) }));
      setNotice("Koneksi bermasalah. Perubahan dibatalkan.");
    }
  }

  return (
    <div className="min-h-dvh bg-cream pb-28">
      <header className="sticky top-0 z-30 border-b border-line bg-cream pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex max-w-[860px] flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <h1 className="font-serif text-xl font-semibold leading-tight">{cafeName}</h1>
              <p className="text-[10px] font-semibold uppercase tracking-widest text-accent">Admin · MejaQR</p>
            </div>
            <AdminNav current="menu" showTables={canEdit} />
          </div>
          <LogoutButton userName={userName} />
        </div>
      </header>

      <main className="mx-auto max-w-[860px] space-y-4 px-4 pt-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-serif text-2xl font-semibold">Kelola Menu</h2>
            <p className="mt-0.5 text-sm text-muted">Atur ketersediaan dan daftar menu secara langsung.</p>
          </div>
          <span className="shrink-0 rounded-full bg-tile px-3 py-1.5 text-xs font-semibold text-accent" data-testid="summary">{active} Aktif · {data.items.length - active} Habis</span>
        </div>

        {!canEdit && <p className="rounded-xl bg-tile px-4 py-2.5 text-[13px] text-muted">Anda bisa menandai menu Habis/Tersedia. Menambah atau mengubah menu khusus pemilik.</p>}
        {notice && <p role="alert" className="rounded-xl border border-accent bg-card px-4 py-2.5 text-sm text-accent">{notice}</p>}

        <label className="relative block">
          <span className="sr-only">Cari menu</span>
          <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted" />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cari nama menu atau kategori..." autoComplete="off"
            className="h-11 w-full rounded-xl border border-line bg-card pl-10 pr-4 text-base outline-none placeholder:text-muted focus:border-accent" />
        </label>

        <div className="flex items-center gap-2">
          <nav aria-label="Filter kategori" className="no-scrollbar flex flex-1 gap-2 overflow-x-auto pb-1">
            {[{ id: "all", name: "Semua", n: data.items.length, off: false }, ...data.categories.map((c) => ({ id: c.id, name: c.name, n: c.itemCount, off: !c.isActive }))].map((c) => (
              <button key={c.id} type="button" onClick={() => setFilter(c.id)} aria-pressed={filter === c.id}
                className={"h-9 shrink-0 rounded-full px-4 text-[13px] font-medium " + (filter === c.id ? "bg-accent text-card" : "border border-line bg-card " + (c.off ? "text-faint" : "text-muted"))}>
                {c.name} ({c.n})
              </button>
            ))}
          </nav>
          {canEdit && <button type="button" onClick={() => setCatSheet(true)} className="h-9 shrink-0 rounded-full border border-line bg-card px-3.5 text-[13px] font-medium">Kelola Kategori</button>}
        </div>

        {visible.length === 0 ? (
          <p className="rounded-xl border border-dashed border-line px-4 py-12 text-center text-sm text-muted">
            {data.items.length === 0 ? "Belum ada menu. Tambahkan menu pertama Anda." : "Tidak ada menu yang cocok."}
          </p>
        ) : (
          <ul className="space-y-2.5">
            {visible.map((i) => (
              <li key={i.id} aria-label={i.name} className={"relative flex items-center gap-3 rounded-xl border border-line bg-card p-3 " + (i.isAvailable ? "" : "bg-card/70")}>
                {i.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={i.imageUrl} alt="" loading="lazy" className={"h-14 w-14 shrink-0 rounded-lg object-cover " + (i.isAvailable ? "" : "grayscale")} />
                ) : (
                  <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-tile text-muted/60"><CategoryIcon categoryName={catName.get(i.categoryId) ?? ""} className="h-6 w-6" /></span>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className={"truncate font-serif text-[16px] font-semibold " + (i.isAvailable ? "" : "text-faint")}>{i.name}</p>
                    {!i.isAvailable && <span className="shrink-0 rounded bg-tile px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-faint">Habis</span>}
                  </div>
                  <p className="truncate text-[13px] text-muted">{catName.get(i.categoryId)}{i.badge ? ` · ${i.badge}` : ""}</p>
                  <p className={"text-sm font-semibold tabular-nums " + (i.isAvailable ? "text-accent" : "text-faint")}>{formatRupiah(i.price)}</p>
                </div>
                <button type="button" role="switch" aria-checked={i.isAvailable} aria-label={`Tersedia ${i.name}`} onClick={() => toggle(i)}
                  className={"flex h-9 shrink-0 items-center gap-2 rounded-full border px-2.5 text-[13px] font-medium " + (i.isAvailable ? "border-line bg-tile text-ink" : "border-line text-faint")}>
                  {i.isAvailable ? "Tersedia" : "Habis"}
                  <span className={"relative h-5 w-9 rounded-full transition-colors " + (i.isAvailable ? "bg-accent" : "bg-line")}>
                    <span className={"absolute top-0.5 h-4 w-4 rounded-full bg-card shadow transition-all " + (i.isAvailable ? "left-[18px]" : "left-0.5")} />
                  </span>
                </button>
                {canEdit && (
                  <div className="relative shrink-0">
                    <button type="button" aria-label={`Menu lainnya ${i.name}`} aria-expanded={menuOpen === i.id} onClick={() => setMenuOpen(menuOpen === i.id ? null : i.id)}
                      className="flex h-9 w-9 items-center justify-center rounded-full text-muted hover:bg-tile"><DotsVerticalIcon className="h-5 w-5" /></button>
                    {menuOpen === i.id && (
                      <div role="menu" className="absolute right-0 top-10 z-20 w-36 overflow-hidden rounded-xl border border-line bg-card shadow-lg">
                        <button role="menuitem" type="button" onClick={() => { setMenuOpen(null); setForm({ item: i }); }} className="flex w-full items-center gap-2 px-3 py-2.5 text-sm hover:bg-tile"><PencilIcon className="h-4 w-4" />Ubah</button>
                        <button role="menuitem" type="button" onClick={() => { setMenuOpen(null); setToDelete(i); }} className="flex w-full items-center gap-2 px-3 py-2.5 text-sm text-accent hover:bg-tile"><TrashIcon className="h-4 w-4" />Hapus</button>
                      </div>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </main>

      {canEdit && (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 mx-auto flex max-w-[860px] justify-start px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <button type="button" onClick={() => setForm({ item: null })} disabled={data.categories.length === 0}
            className="pointer-events-auto inline-flex h-12 items-center gap-2 rounded-full bg-accent px-5 text-[15px] font-semibold text-card shadow-lg disabled:bg-faint">
            <PlusIcon className="h-5 w-5" />Tambah Menu
          </button>
        </div>
      )}

      {form && <ItemForm item={form.item} categories={data.categories.filter((c) => c.isActive || c.id === form.item?.categoryId)} onClose={() => setForm(null)}
        onSave={async (input) => { const res = await api.saveItem(input); if (res.ok) { apply(res); setForm(null); } return res; }} />}

      {toDelete && (
        <Sheet title="Hapus menu?" onClose={() => setToDelete(null)} footer={
          <div className="flex gap-3">
            <button type="button" onClick={() => setToDelete(null)} className="h-12 flex-1 rounded-xl border border-line bg-card text-[15px] font-medium">Batal</button>
            <button type="button" onClick={async () => { const t = toDelete; setToDelete(null); apply(await api.removeItem(t.id)); }} className="h-12 flex-1 rounded-xl bg-accent text-[15px] font-semibold text-card">Ya, hapus</button>
          </div>}>
          <p className="text-[15px]">&ldquo;{toDelete.name}&rdquo; akan dihapus dari menu.</p>
          <p className="mt-2 text-sm text-muted">Jika menu ini pernah dipesan, hapus tidak bisa dilakukan. Tandai Habis saja.</p>
        </Sheet>
      )}

      {catSheet && <CategorySheet categories={data.categories} api={api} onClose={() => setCatSheet(false)} onResult={apply} />}
    </div>
  );
}

function ItemForm({ item, categories, onClose, onSave }: {
  item: AdminItem | null; categories: AdminCategory[]; onClose: () => void; onSave: (v: Parameters<typeof real.saveItem>[0]) => Promise<MenuResult>;
}) {
  const [v, setV] = useState({
    name: item?.name ?? "", categoryId: item?.categoryId ?? categories[0]?.id ?? "", price: item ? String(item.price) : "",
    description: item?.description ?? "", imageUrl: item?.imageUrl ?? "", badge: item?.badge ?? "", isAvailable: item?.isAvailable ?? true,
  });
  const [err, setErr] = useState<{ field: string; message: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [imgBad, setImgBad] = useState(false);
  const set = <K extends keyof typeof v>(k: K, val: (typeof v)[K]) => { setV((s) => ({ ...s, [k]: val })); setErr(null); if (k === "imageUrl") setImgBad(false); };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const input = { ...(item ? { id: item.id } : {}), ...v };
    const check = validateItem(input);
    if (!check.ok) { setErr({ field: check.field, message: check.message }); return; }
    setSaving(true);
    try {
      const res = await onSave(input);
      if (!res.ok) setErr({ field: res.field ?? "form", message: res.message });
    } catch { setErr({ field: "form", message: "Koneksi bermasalah. Coba lagi." }); }
    finally { setSaving(false); }
  }

  const fieldErr = (f: string) => (err?.field === f ? <p role="alert" className="mt-1 text-[13px] text-accent">{err.message}</p> : null);
  const input = "mt-1.5 h-12 w-full rounded-xl border border-line bg-cream px-4 text-base outline-none focus:border-accent";
  const priceNum = /^\d{1,9}$/.test(v.price) ? Number(v.price) : null;
  const showImg = /^https?:\/\//i.test(v.imageUrl.trim()) && !imgBad;

  return (
    <Sheet title={item ? "Ubah Menu" : "Tambah Menu"} onClose={onClose} footer={
      <div className="flex gap-3">
        <button type="button" onClick={onClose} className="h-12 flex-1 rounded-xl border border-line bg-card text-[15px] font-medium">Batal</button>
        <button type="submit" form="item-form" disabled={saving} className="h-12 flex-1 rounded-xl bg-accent text-[15px] font-semibold text-card disabled:bg-faint">{saving ? "Menyimpan…" : "Simpan"}</button>
      </div>}>
      <form id="item-form" onSubmit={submit} noValidate className="space-y-4">
        <div><label htmlFor="f-name" className="text-sm font-medium">Nama menu</label>
          <input id="f-name" value={v.name} onChange={(e) => set("name", e.target.value)} maxLength={120} className={input} placeholder="Contoh: Kopi Susu Gula Aren" />{fieldErr("name")}</div>
        <div><label htmlFor="f-cat" className="text-sm font-medium">Kategori</label>
          <select id="f-cat" value={v.categoryId} onChange={(e) => set("categoryId", e.target.value)} className={input}>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>{fieldErr("categoryId")}</div>
        <div><label htmlFor="f-price" className="text-sm font-medium">Harga (Rupiah)</label>
          <input id="f-price" value={v.price} onChange={(e) => set("price", e.target.value.replace(/\D/g, "").slice(0, 9))} inputMode="numeric" className={input} placeholder="22000" />
          <p className="mt-1 text-[13px] text-muted">{priceNum !== null ? formatRupiah(priceNum) : "Isi angka saja, tanpa titik."}</p>{fieldErr("price")}</div>
        <div><label htmlFor="f-desc" className="text-sm font-medium">Deskripsi <span className="font-normal text-muted">(opsional)</span></label>
          <textarea id="f-desc" value={v.description} onChange={(e) => set("description", e.target.value)} maxLength={500} rows={2} className={input + " h-auto resize-none py-3"} />{fieldErr("description")}</div>
        <div><label htmlFor="f-img" className="text-sm font-medium">Link foto <span className="font-normal text-muted">(opsional)</span></label>
          <input id="f-img" value={v.imageUrl} onChange={(e) => set("imageUrl", e.target.value)} inputMode="url" autoCapitalize="none" className={input} placeholder="https://..." />
          {showImg && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={v.imageUrl.trim()} alt="Pratinjau foto" onError={() => setImgBad(true)} className="mt-2 h-24 w-24 rounded-lg border border-line object-cover" />
          )}
          {imgBad && <p className="mt-1 text-[13px] text-muted">Foto tidak bisa dimuat dari link ini.</p>}{fieldErr("imageUrl")}</div>
        <div><label htmlFor="f-badge" className="text-sm font-medium">Label <span className="font-normal text-muted">(opsional)</span></label>
          <input id="f-badge" value={v.badge} onChange={(e) => set("badge", e.target.value)} list="badge-options" maxLength={30} className={input} placeholder="Best Seller, Baru, ..." />
          <datalist id="badge-options"><option value="Best Seller" /><option value="Baru" /></datalist>{fieldErr("badge")}</div>
        <label className="flex items-center gap-3 rounded-xl border border-line bg-cream px-4 py-3 text-sm font-medium">
          <input type="checkbox" checked={v.isAvailable} onChange={(e) => set("isAvailable", e.target.checked)} className="h-5 w-5 accent-accent" />Tersedia untuk dipesan
        </label>
        {err?.field === "form" && <p role="alert" className="text-sm text-accent">{err.message}</p>}
      </form>
    </Sheet>
  );
}

function CategorySheet({ categories, api, onClose, onResult }: { categories: AdminCategory[]; api: MenuApi; onClose: () => void; onResult: (r: MenuResult) => boolean }) {
  const [newName, setNewName] = useState("");
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);
  const [armed, setArmed] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  async function go(p: Promise<MenuResult>) {
    try { const res = await p; const ok = onResult(res); setMsg(ok ? null : res.ok ? null : res.message); return ok; }
    catch { setMsg("Koneksi bermasalah. Coba lagi."); return false; }
  }
  const btn = "flex h-9 w-9 items-center justify-center rounded-full text-muted hover:bg-tile disabled:opacity-30";

  return (
    <Sheet title="Kelola Kategori" onClose={onClose}>
      {msg && <p role="alert" className="mb-3 rounded-xl border border-accent px-3 py-2 text-sm text-accent">{msg}</p>}
      <ul className="space-y-2">
        {categories.map((c, idx) => (
          <li key={c.id} aria-label={`Kategori ${c.name}`} className="rounded-xl border border-line bg-cream p-3">
            {editing?.id === c.id ? (
              <form className="flex gap-2" onSubmit={async (e) => { e.preventDefault(); if (await go(api.saveCategory({ id: c.id, name: editing.name }))) setEditing(null); }}>
                <input aria-label={`Nama kategori ${c.name}`} autoFocus value={editing.name} onChange={(e) => setEditing({ id: c.id, name: e.target.value })} maxLength={60}
                  onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); setEditing(null); } }}
                  className="h-10 min-w-0 flex-1 rounded-lg border border-line bg-card px-3 text-base outline-none focus:border-accent" />
                <button type="submit" className="h-10 rounded-lg bg-accent px-3 text-sm font-semibold text-card">Simpan</button>
              </form>
            ) : (
              <div className="flex items-center gap-1">
                <div className="min-w-0 flex-1">
                  <p className={"truncate text-[15px] font-medium " + (c.isActive ? "" : "text-faint")}>{c.name}</p>
                  <p className="text-xs text-muted">{c.itemCount} menu{c.isActive ? "" : " · disembunyikan"}</p>
                </div>
                <button type="button" className={btn} aria-label={`Naikkan ${c.name}`} disabled={idx === 0} onClick={() => go(api.moveCategory(c.id, "up"))}><ArrowUpIcon className="h-4 w-4" /></button>
                <button type="button" className={btn} aria-label={`Turunkan ${c.name}`} disabled={idx === categories.length - 1} onClick={() => go(api.moveCategory(c.id, "down"))}><ArrowDownIcon className="h-4 w-4" /></button>
                <button type="button" className={btn} aria-label={`Ubah nama ${c.name}`} onClick={() => setEditing({ id: c.id, name: c.name })}><PencilIcon className="h-4 w-4" /></button>
                <button type="button" role="switch" aria-checked={c.isActive} aria-label={`Tampilkan ${c.name}`} onClick={() => go(api.toggleCategory(c.id, !c.isActive))}
                  className={"relative mx-1 h-5 w-9 shrink-0 rounded-full " + (c.isActive ? "bg-accent" : "bg-line")}>
                  <span className={"absolute top-0.5 h-4 w-4 rounded-full bg-card shadow transition-all " + (c.isActive ? "left-[18px]" : "left-0.5")} />
                </button>
                {armed === c.id ? (
                  <span className="flex items-center gap-2 pl-1 text-xs">
                    <button type="button" onClick={async () => { setArmed(null); await go(api.removeCategory(c.id)); }} className="font-semibold text-accent" aria-label={`Ya, hapus ${c.name}`}>Ya, hapus</button>
                    <button type="button" onClick={() => setArmed(null)} className="text-muted">Tidak</button>
                  </span>
                ) : (
                  <button type="button" className={btn} aria-label={`Hapus kategori ${c.name}`} onClick={() => setArmed(c.id)}><TrashIcon className="h-4 w-4" /></button>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
      <form className="mt-4 flex gap-2" onSubmit={async (e) => { e.preventDefault(); if (await go(api.saveCategory({ name: newName }))) setNewName(""); }}>
        <input aria-label="Nama kategori baru" value={newName} onChange={(e) => setNewName(e.target.value)} maxLength={60} placeholder="Kategori baru, mis. Dessert"
          className="h-12 min-w-0 flex-1 rounded-xl border border-line bg-cream px-4 text-base outline-none focus:border-accent" />
        <button type="submit" className="h-12 rounded-xl bg-accent px-4 text-[15px] font-semibold text-card">Tambah</button>
      </form>
    </Sheet>
  );
}

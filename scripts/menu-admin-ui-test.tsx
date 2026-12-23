// Uji layar Kelola Menu (tanpa browser/database).  npm run test:ui
import "./jsdom-setup";
import type { AdminMenuData, AdminItem } from "../src/lib/admin-menu";
import type { MenuResult } from "../src/lib/admin-menu-run";

let fail = 0;
const ok = (name: string, cond: boolean, extra = "") => { console.log(`${cond ? "PASS" : "FAIL"}  ${name}${extra ? "  " + extra : ""}`); if (!cond) fail++; };

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const item = (n: number, categoryId: string, name: string, price: number, over: Partial<AdminItem> = {}): AdminItem =>
  ({ id: U(n), categoryId, name, description: null, price, imageUrl: null, badge: null, isAvailable: true, ...over });
const KOPI = U(101), NONKOPI = U(102), SNACK = U(103);
const seedData = (): AdminMenuData => ({
  categories: [
    { id: KOPI, name: "Kopi", isActive: true, sortOrder: 1, itemCount: 2 },
    { id: NONKOPI, name: "Non-Kopi", isActive: true, sortOrder: 2, itemCount: 1 },
    { id: SNACK, name: "Snack", isActive: false, sortOrder: 3, itemCount: 1 },
  ],
  items: [
    item(1, KOPI, "Kopi Susu Gula Aren", 22000, { badge: "Best Seller", description: "Espresso, susu, gula aren." }),
    item(2, KOPI, "Cappuccino", 24000, { isAvailable: false }),
    item(3, NONKOPI, "Matcha Latte", 26000),
    item(4, SNACK, "Pisang Goreng Keju", 18000),
  ],
});

async function main() {
  const { render, screen, fireEvent, waitFor, cleanup, within } = await import("@testing-library/react");
  const { MenuManager } = await import("../src/app/admin/menu/menu-manager");

  // API palsu dengan data di memori; bisa ditahan (deferred) atau dipaksa gagal
  function makeApi() {
    const st = { data: seedData(), calls: [] as string[], hold: null as null | Promise<void>, failNext: null as null | { message: string; field?: string } };
    const done = async (label: string, mutate: () => void): Promise<MenuResult> => {
      st.calls.push(label);
      if (st.hold) await st.hold;
      if (st.failNext) { const f = st.failNext; st.failNext = null; return { ok: false, ...f }; }
      mutate();
      return { ok: true, data: structuredClone(st.data) };
    };
    const api = {
      toggleItem: (id: string, a: boolean) => done(`toggle:${id.slice(-1)}:${a}`, () => { st.data.items = st.data.items.map((i) => i.id === id ? { ...i, isAvailable: a } : i); }),
      saveItem: (inp: any) => done(`save:${inp.id ? "edit" : "new"}:${inp.name}:${inp.price}`, () => {
        if (inp.id) st.data.items = st.data.items.map((i) => i.id === inp.id ? { ...i, ...inp, price: Number(inp.price), description: inp.description || null, imageUrl: inp.imageUrl || null, badge: inp.badge || null } : i);
        else st.data.items = [...st.data.items, item(50, inp.categoryId, inp.name, Number(inp.price), { isAvailable: inp.isAvailable })];
      }),
      removeItem: (id: string) => done(`remove:${id.slice(-1)}`, () => { st.data.items = st.data.items.filter((i) => i.id !== id); }),
      saveCategory: (inp: any) => done(`cat-save:${inp.id ? "edit" : "new"}:${inp.name}`, () => {
        if (inp.id) st.data.categories = st.data.categories.map((c) => c.id === inp.id ? { ...c, name: inp.name } : c);
        else st.data.categories = [...st.data.categories, { id: U(200), name: inp.name, isActive: true, sortOrder: 9, itemCount: 0 }];
      }),
      toggleCategory: (id: string, a: boolean) => done(`cat-toggle:${id.slice(-1)}:${a}`, () => { st.data.categories = st.data.categories.map((c) => c.id === id ? { ...c, isActive: a } : c); }),
      moveCategory: (id: string, d: string) => done(`cat-move:${id.slice(-1)}:${d}`, () => {}),
      removeCategory: (id: string) => done(`cat-remove:${id.slice(-1)}`, () => { st.data.categories = st.data.categories.filter((c) => c.id !== id); }),
    };
    return { st, api: api as any };
  }
  const mount = (canEdit: boolean, m = makeApi()) => ({ m, ...render(<MenuManager cafeName="Kopi Senja" userName="Pak Budi" canEdit={canEdit} initial={structuredClone(m.st.data)} api={m.api} />) });
  const row = (name: string) => within(screen.getByRole("listitem", { name }));
  const sw = (name: string) => screen.getByRole("switch", { name: `Tersedia ${name}` });

  // ---- tampilan pemilik ----
  let { m } = mount(true);
  ok("ringkasan: 3 Aktif · 1 Habis", screen.getByTestId("summary").textContent === "3 Aktif · 1 Habis");
  ok("chip kategori dengan jumlah", !!screen.getByRole("button", { name: "Semua (4)" }) && !!screen.getByRole("button", { name: "Kopi (2)" }) && !!screen.getByRole("button", { name: "Snack (1)" }));
  ok("baris: nama, kategori, label, harga", !!row("Kopi Susu Gula Aren").getByText("Kopi · Best Seller") && !!row("Kopi Susu Gula Aren").getByText("Rp 22.000"));
  ok("menu habis diberi penanda & toggle mati", sw("Cappuccino").getAttribute("aria-checked") === "false" && !!row("Cappuccino").getByText("Habis", { selector: "span" }));
  ok("pemilik: ada Tambah Menu, Kelola Kategori, menu ⋮", !!screen.getByRole("button", { name: "Tambah Menu" }) && !!screen.getByRole("button", { name: "Kelola Kategori" }) && !!screen.getByRole("button", { name: "Menu lainnya Cappuccino" }));

  // ---- cari & filter ----
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "MATCHA" } });
  ok("cari nama (huruf besar)", !!screen.queryByRole("listitem", { name: "Matcha Latte" }) && !screen.queryByRole("listitem", { name: "Cappuccino" }));
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "non-kopi" } });
  ok("cari nama kategori", !!screen.queryByRole("listitem", { name: "Matcha Latte" }) && !screen.queryByRole("listitem", { name: "Kopi Susu Gula Aren" }));
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "xyz" } });
  ok("cari tanpa hasil: pesan kosong", !!screen.queryByText("Tidak ada menu yang cocok."));
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "" } });
  fireEvent.click(screen.getByRole("button", { name: "Kopi (2)" }));
  ok("filter Kopi: hanya 2 menu kopi", screen.getAllByRole("listitem").length === 2 && screen.getByRole("button", { name: "Kopi (2)" }).getAttribute("aria-pressed") === "true");
  fireEvent.click(screen.getByRole("button", { name: "Semua (4)" }));

  // ---- toggle optimistis ----
  let release!: () => void; m.st.hold = new Promise<void>((r) => { release = r; });
  fireEvent.click(sw("Matcha Latte"));
  ok("toggle: berubah SEKETIKA sebelum server menjawab", sw("Matcha Latte").getAttribute("aria-checked") === "false" && screen.getByTestId("summary").textContent === "2 Aktif · 2 Habis");
  release(); m.st.hold = null;
  await waitFor(() => { if (!m.st.calls.includes(`toggle:3:false`)) throw new Error("belum"); });
  ok("toggle: server dipanggil dengan nilai benar", true);
  m.st.failNext = { message: "Gagal. Coba lagi." };
  fireEvent.click(sw("Matcha Latte"));
  await waitFor(() => screen.getByRole("alert"));
  ok("toggle gagal: dikembalikan ke semula & pesan tampil", sw("Matcha Latte").getAttribute("aria-checked") === "false" && screen.getByRole("alert").textContent === "Gagal. Coba lagi.");
  cleanup();

  // ---- tambah menu ----
  ({ m } = mount(true));
  fireEvent.click(screen.getByRole("button", { name: "Tambah Menu" }));
  let dlg = within(screen.getByRole("dialog", { name: "Tambah Menu" }));
  fireEvent.click(dlg.getByRole("button", { name: "Simpan" }));
  ok("form kosong: error nama (tidak memanggil server)", !!dlg.queryByText("Nama menu wajib diisi.") && m.st.calls.length === 0);
  fireEvent.change(dlg.getByLabelText("Nama menu"), { target: { value: "Es Teh Manis" } });
  fireEvent.change(dlg.getByLabelText("Harga (Rupiah)"), { target: { value: "12.500" } });
  ok("harga hanya angka + pratinjau Rp 12.500", (dlg.getByLabelText("Harga (Rupiah)") as HTMLInputElement).value === "12500" && !!dlg.queryByText("Rp 12.500"));
  fireEvent.change(dlg.getByLabelText(/Link foto/), { target: { value: "javascript:alert(1)" } });
  fireEvent.click(dlg.getByRole("button", { name: "Simpan" }));
  ok("link foto berbahaya ditolak di form", !!dlg.queryByText(/diawali http/) && m.st.calls.length === 0);
  fireEvent.change(dlg.getByLabelText(/Link foto/), { target: { value: "" } });
  m.st.failNext = { message: "Nama kategori itu sudah ada.", field: "name" };
  fireEvent.click(dlg.getByRole("button", { name: "Simpan" }));
  await waitFor(() => dlg.getByText("Nama kategori itu sudah ada."));
  ok("error dari server tampil di bawah kolom & form tetap terbuka", !!screen.queryByRole("dialog", { name: "Tambah Menu" }));
  fireEvent.click(dlg.getByRole("button", { name: "Simpan" }));
  await waitFor(() => { if (screen.queryByRole("dialog")) throw new Error("masih terbuka"); });
  ok("simpan baru: server menerima nama & harga, daftar ter-update", m.st.calls.includes("save:new:Es Teh Manis:12500") && !!screen.queryByRole("listitem", { name: "Es Teh Manis" }));
  cleanup();

  // ---- ubah menu ----
  ({ m } = mount(true));
  fireEvent.click(screen.getByRole("button", { name: "Menu lainnya Kopi Susu Gula Aren" }));
  fireEvent.click(screen.getByRole("menuitem", { name: "Ubah" }));
  dlg = within(screen.getByRole("dialog", { name: "Ubah Menu" }));
  ok("form ubah terisi data lama", (dlg.getByLabelText("Nama menu") as HTMLInputElement).value === "Kopi Susu Gula Aren" && (dlg.getByLabelText("Harga (Rupiah)") as HTMLInputElement).value === "22000" && (dlg.getByLabelText(/Label/) as HTMLInputElement).value === "Best Seller");
  fireEvent.change(dlg.getByLabelText("Harga (Rupiah)"), { target: { value: "23000" } });
  fireEvent.click(dlg.getByRole("button", { name: "Simpan" }));
  await waitFor(() => { if (!screen.queryByText("Rp 23.000")) throw new Error("belum"); });
  ok("ubah harga: tampil Rp 23.000", m.st.calls.includes("save:edit:Kopi Susu Gula Aren:23000"));
  // Esc menutup
  fireEvent.click(screen.getByRole("button", { name: "Menu lainnya Cappuccino" }));
  fireEvent.click(screen.getByRole("menuitem", { name: "Ubah" }));
  ok("kategori nonaktif tidak jadi pilihan baru, kategori menu ini tetap ada", (screen.getByLabelText("Kategori") as HTMLSelectElement).options.length === 2);
  fireEvent.keyDown(document, { key: "Escape" });
  ok("Esc menutup form", screen.queryByRole("dialog") === null);

  // ---- hapus ----
  fireEvent.click(screen.getByRole("button", { name: "Menu lainnya Matcha Latte" }));
  fireEvent.click(screen.getByRole("menuitem", { name: "Hapus" }));
  ok("hapus: minta konfirmasi dulu", !!screen.queryByRole("dialog", { name: "Hapus menu?" }) && !m.st.calls.some((c) => c.startsWith("remove")));
  m.st.failNext = { message: "Menu ini sudah pernah dipesan, jadi tidak bisa dihapus. Tandai Habis saja." };
  fireEvent.click(screen.getByRole("button", { name: "Ya, hapus" }));
  await waitFor(() => screen.getByRole("alert"));
  ok("hapus ditolak server: pesan jelas, menu tetap ada", screen.getByRole("alert").textContent!.includes("Tandai Habis saja") && !!screen.queryByRole("listitem", { name: "Matcha Latte" }));
  fireEvent.click(screen.getByRole("button", { name: "Menu lainnya Matcha Latte" }));
  fireEvent.click(screen.getByRole("menuitem", { name: "Hapus" }));
  fireEvent.click(screen.getByRole("button", { name: "Ya, hapus" }));
  await waitFor(() => { if (screen.queryByRole("listitem", { name: "Matcha Latte" })) throw new Error("masih ada"); });
  ok("hapus berhasil: baris hilang", m.st.calls.includes("remove:3"));
  cleanup();

  // ---- kategori ----
  ({ m } = mount(true));
  fireEvent.click(screen.getByRole("button", { name: "Kelola Kategori" }));
  const cs = within(screen.getByRole("dialog", { name: "Kelola Kategori" }));
  ok("daftar kategori + jumlah menu + yang disembunyikan", !!cs.getByText("2 menu") && !!cs.getByText("1 menu · disembunyikan"));
  ok("tombol naik dinonaktifkan pada kategori pertama, turun pada terakhir", (cs.getByRole("button", { name: "Naikkan Kopi" }) as HTMLButtonElement).disabled && (cs.getByRole("button", { name: "Turunkan Snack" }) as HTMLButtonElement).disabled);
  fireEvent.click(cs.getByRole("button", { name: "Turunkan Kopi" }));
  await waitFor(() => { if (!m.st.calls.includes("cat-move:1:down")) throw new Error("belum"); });
  ok("pindah kategori memanggil server", true);
  fireEvent.change(cs.getByLabelText("Nama kategori baru"), { target: { value: "Dessert" } });
  fireEvent.click(cs.getByRole("button", { name: "Tambah" }));
  await waitFor(() => cs.getByLabelText("Kategori Dessert"));
  ok("tambah kategori: muncul di daftar & kolom dikosongkan", (cs.getByLabelText("Nama kategori baru") as HTMLInputElement).value === "");
  fireEvent.click(cs.getByRole("button", { name: "Ubah nama Kopi" }));
  fireEvent.change(cs.getByLabelText("Nama kategori Kopi"), { target: { value: "Kopi Hitam" } });
  fireEvent.submit(cs.getByLabelText("Nama kategori Kopi").closest("form")!);
  await waitFor(() => cs.getByLabelText("Kategori Kopi Hitam"));
  ok("ganti nama kategori", m.st.calls.includes("cat-save:edit:Kopi Hitam"));
  m.st.failNext = { message: "Nama kategori itu sudah ada.", field: "name" };
  fireEvent.change(cs.getByLabelText("Nama kategori baru"), { target: { value: "Snack" } });
  fireEvent.click(cs.getByRole("button", { name: "Tambah" }));
  await waitFor(() => cs.getByRole("alert"));
  ok("kategori duplikat: pesan error tampil", cs.getByRole("alert").textContent === "Nama kategori itu sudah ada.");
  fireEvent.click(cs.getByRole("switch", { name: "Tampilkan Snack" }));
  await waitFor(() => { if (!m.st.calls.includes("cat-toggle:3:true")) throw new Error("belum"); });
  ok("aktifkan kategori tersembunyi", true);
  fireEvent.click(cs.getByRole("button", { name: "Hapus kategori Dessert" }));
  ok("hapus kategori: konfirmasi dua langkah", !!cs.queryByRole("button", { name: "Ya, hapus Dessert" }) && !m.st.calls.some((c) => c.startsWith("cat-remove")));
  fireEvent.click(cs.getByRole("button", { name: "Ya, hapus Dessert" }));
  await waitFor(() => { if (cs.queryByLabelText("Kategori Dessert")) throw new Error("masih ada"); });
  ok("hapus kategori kosong berhasil", true);
  cleanup();

  // ---- staf (bukan pemilik) ----
  ({ m } = mount(false));
  ok("staf: tanpa tombol tambah/kategori/menu ⋮", screen.queryByRole("button", { name: "Tambah Menu" }) === null && screen.queryByRole("button", { name: "Kelola Kategori" }) === null && screen.queryByRole("button", { name: /Menu lainnya/ }) === null);
  ok("staf: ada keterangan khusus pemilik", !!screen.queryByText(/khusus pemilik/));
  fireEvent.click(sw("Cappuccino"));
  await waitFor(() => { if (!m.st.calls.includes("toggle:2:true")) throw new Error("belum"); });
  ok("staf: tetap bisa menandai Tersedia/Habis", sw("Cappuccino").getAttribute("aria-checked") === "true");
  cleanup();

  console.log(fail === 0 ? "\nSEMUA LULUS" : `\n${fail} GAGAL`);
  process.exit(fail === 0 ? 0 : 1);
}
main().catch((e) => { console.error(e); process.exit(1); });

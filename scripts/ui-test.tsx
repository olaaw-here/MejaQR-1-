// Uji interaksi UI (tanpa browser & tanpa database) memakai jsdom.  npm run test:ui
import "./jsdom-setup";
import type { CafeMenu } from "../src/lib/menu";

let fail = 0;
const ok = (name: string, cond: boolean, extra = "") => { console.log(`${cond ? "PASS" : "FAIL"}  ${name}${extra ? "  " + extra : ""}`); if (!cond) fail++; };

const opt = (id: string, name: string, extraPrice = 0) => ({ id, name, extraPrice });
const menu: CafeMenu = {
  cafe: { id: "c1", name: "Kopi Senja", slug: "kopi-senja", logoUrl: null, primaryColor: "#B4491F" },
  categories: [
    { id: "cat-kopi", name: "Kopi", items: [
      { id: "kopi", name: "Kopi Susu Gula Aren", description: "Espresso, susu segar, gula aren cair.", price: 22000, imageUrl: null, badge: "Best Seller", isAvailable: true, optionGroups: [
        { id: "g-gula", name: "Pilihan Gula", isRequired: true, maxSelect: 1, options: [opt("normal", "Normal"), opt("less", "Less Sugar"), opt("tanpa", "Tanpa Gula")] },
        { id: "g-suhu", name: "Pilihan Suhu", isRequired: true, maxSelect: 1, options: [opt("dingin", "Dingin"), opt("panas", "Panas")] },
        { id: "g-tambah", name: "Tambahan", isRequired: false, maxSelect: 2, options: [opt("shot", "Extra Shot", 5000), opt("oat", "Oat Milk", 8000), opt("boba", "Boba", 6000)] },
      ] },
      { id: "cap", name: "Cappuccino", description: "Espresso dengan susu steam.", price: 24000, imageUrl: null, badge: null, isAvailable: false, optionGroups: [] },
    ] },
    { id: "cat-makan", name: "Makanan Berat", items: [
      { id: "nasgor", name: "Nasi Goreng Kampung", description: "Telur mata sapi, ayam suwir.", price: 32000, imageUrl: null, badge: null, isAvailable: true, optionGroups: [] },
    ] },
  ],
};

async function main() {
  const React = await import("react");
  const { render, screen, fireEvent, within, cleanup } = await import("@testing-library/react");
  const { MenuView } = await import("../src/app/[slug]/menu-view");
  const { CartProvider } = await import("../src/app/[slug]/cart-context");
  const mount = () => render(<CartProvider slug="kopi-senja"><MenuView menu={menu} tableNumber="07" token="tok07" /></CartProvider>);
  const q = (t: string | RegExp) => screen.queryByText(t);
  void React;

  mount();
  ok("lencana Meja 07 tampil", !!q("Meja 07") || !!screen.queryByText(/Meja\s*07/));
  ok("menu habis tidak punya tombol tambah", screen.queryByRole("button", { name: "Tambah Cappuccino" }) === null);
  ok("menu habis tidak bisa dibuka detailnya", screen.queryByRole("button", { name: "Lihat detail Cappuccino" }) === null);
  ok("keranjang kosong: bar tidak tampil", screen.queryByText(/item · Rp/) === null);

  // + pada menu tanpa opsi langsung masuk keranjang
  fireEvent.click(screen.getByRole("button", { name: "Tambah Nasi Goreng Kampung" }));
  ok("quick add: 1 item · Rp 32.000", !!q("1 item · Rp 32.000"));

  // + pada menu dengan opsi membuka detail
  fireEvent.click(screen.getByRole("button", { name: "Tambah Kopi Susu Gula Aren" }));
  ok("tombol + minuman membuka sheet", !!screen.queryByRole("dialog"));
  fireEvent.keyDown(document, { key: "Escape" });
  ok("Esc menutup sheet", screen.queryByRole("dialog") === null);

  // ketuk kartu -> sheet
  fireEvent.click(screen.getByRole("button", { name: "Lihat detail Kopi Susu Gula Aren" }));
  const dlg = screen.getByRole("dialog");
  const d = within(dlg);
  ok("sheet: nama, deskripsi, badge", !!d.getByText("Kopi Susu Gula Aren") && !!d.getByText(/Espresso, susu segar/) && !!d.getByText("Best Seller"));
  ok("sheet: grup wajib diberi label (Wajib)", d.getAllByText("(Wajib)").length === 2);
  ok("default: Normal & Dingin terpilih", d.getByRole("radio", { name: "Normal" }).getAttribute("aria-checked") === "true" && d.getByRole("radio", { name: "Dingin" }).getAttribute("aria-checked") === "true");
  const cta = () => d.getByRole("button", { name: /Tambah\s*Rp/ }).textContent;
  ok("CTA awal Rp 22.000", cta()?.includes("Rp 22.000") === true, cta() ?? "");

  fireEvent.click(d.getByRole("radio", { name: "Normal" }));
  ok("grup wajib tidak bisa dikosongkan", d.getByRole("radio", { name: "Normal" }).getAttribute("aria-checked") === "true");
  fireEvent.click(d.getByRole("radio", { name: /Less Sugar/ }));
  ok("ganti pilihan: Less terpilih, Normal tidak", d.getByRole("radio", { name: /Less Sugar/ }).getAttribute("aria-checked") === "true" && d.getByRole("radio", { name: "Normal" }).getAttribute("aria-checked") === "false");

  fireEvent.click(d.getByRole("checkbox", { name: /Extra Shot/ }));
  ok("Extra Shot: Rp 27.000", cta()?.includes("Rp 27.000") === true, cta() ?? "");
  fireEvent.click(d.getByRole("checkbox", { name: /Oat Milk/ }));
  ok("+ Oat Milk: Rp 35.000", cta()?.includes("Rp 35.000") === true, cta() ?? "");
  ok("batas maks 2 tambahan: Boba dinonaktifkan", (d.getByRole("checkbox", { name: /Boba/ }) as HTMLInputElement).disabled === true);
  fireEvent.click(d.getByRole("checkbox", { name: /Oat Milk/ }));
  ok("lepas Oat Milk: Rp 27.000 & Boba aktif lagi", cta()?.includes("Rp 27.000") === true && (d.getByRole("checkbox", { name: /Boba/ }) as HTMLInputElement).disabled === false);

  fireEvent.click(d.getByRole("button", { name: "Tambah jumlah" }));
  ok("qty 2: Rp 54.000", cta()?.includes("Rp 54.000") === true, cta() ?? "");
  ok("tombol kurang aktif di qty 2", (d.getByRole("button", { name: "Kurangi jumlah" }) as HTMLButtonElement).disabled === false);

  fireEvent.change(d.getByLabelText(/Catatan untuk barista/), { target: { value: "es sedikit" } });
  fireEvent.click(d.getByRole("button", { name: /Tambah\s*Rp/ }));
  ok("setelah Tambah: sheet menutup", screen.queryByRole("dialog") === null);
  ok("keranjang: 3 item · Rp 86.000 (32.000 + 2x27.000)", !!q("3 item · Rp 86.000"));

  // konfigurasi identik + catatan sama -> digabung; beda catatan -> baris baru
  fireEvent.click(screen.getByRole("button", { name: "Lihat detail Kopi Susu Gula Aren" }));
  const d2 = within(screen.getByRole("dialog"));
  fireEvent.click(d2.getByRole("radio", { name: /Less Sugar/ }));
  fireEvent.click(d2.getByRole("checkbox", { name: /Extra Shot/ }));
  fireEvent.change(d2.getByLabelText(/Catatan untuk barista/), { target: { value: "ES SEDIKIT" } });
  fireEvent.click(d2.getByRole("button", { name: /Tambah\s*Rp/ }));
  ok("konfigurasi sama digabung: 4 item · Rp 113.000", !!q("4 item · Rp 113.000"));

  const stored = JSON.parse(localStorage.getItem("mejaqr-cart:kopi-senja") ?? "[]");
  ok("tersimpan di localStorage: 2 baris", stored.length === 2, `got ${stored.length}`);

  // muat ulang: keranjang pulih
  cleanup();
  mount();
  ok("setelah reload keranjang pulih: 4 item · Rp 113.000", !!q("4 item · Rp 113.000"));

  // data rusak di localStorage tidak membuat error
  cleanup();
  localStorage.setItem("mejaqr-cart:kopi-senja", "{bukan json");
  mount();
  ok("data rusak diabaikan, keranjang kosong", screen.queryByText(/item · Rp/) === null);
  cleanup();
  localStorage.setItem("mejaqr-cart:kopi-senja", JSON.stringify([{ key: "x", itemId: "i", name: "n", note: "", optionIds: [], optionNames: [], unitPrice: -5, qty: 1 }, { evil: true }]));
  mount();
  ok("baris tidak valid (harga negatif) ditolak", screen.queryByText(/item · Rp/) === null);
  cleanup();
  localStorage.clear();

  // pencarian & filter
  mount();
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "pizza" } });
  ok("cari 'pizza': keadaan kosong", !!q("Belum ada menu yang cocok"));
  fireEvent.click(screen.getByRole("button", { name: "Hapus pencarian" }));
  ok("hapus pencarian: menu kembali", !!screen.queryByText("Nasi Goreng Kampung"));
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "TELUR" } });
  ok("cari 'TELUR' (deskripsi, huruf besar): hanya nasi goreng", !!screen.queryByText("Nasi Goreng Kampung") && !screen.queryByText("Kopi Susu Gula Aren"));
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "" } });
  fireEvent.click(screen.getByRole("button", { name: "Makanan Berat" }));
  ok("chip Makanan Berat: kopi tersembunyi", !screen.queryByText("Kopi Susu Gula Aren") && !!screen.queryByText("Nasi Goreng Kampung"));
  ok("chip aktif aria-pressed", screen.getByRole("button", { name: "Makanan Berat" }).getAttribute("aria-pressed") === "true");

  console.log(fail === 0 ? "\nSEMUA LULUS" : `\n${fail} GAGAL`);
  process.exit(fail === 0 ? 0 : 1);
}
main().catch((e) => { console.error(e); process.exit(1); });

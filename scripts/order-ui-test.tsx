// Uji layar keranjang/kirim pesanan (tanpa browser & database).  npm run test:ui
import "./jsdom-setup";
import type { CafeMenu } from "../src/lib/menu";

let fail = 0;
const ok = (name: string, cond: boolean, extra = "") => { console.log(`${cond ? "PASS" : "FAIL"}  ${name}${extra ? "  " + extra : ""}`); if (!cond) fail++; };

const opt = (id: string, name: string, extraPrice = 0) => ({ id, name, extraPrice });
const menu: CafeMenu = {
  cafe: { id: "c1", name: "Kopi Senja", slug: "kopi-senja", logoUrl: null, primaryColor: "#B4491F" },
  categories: [{ id: "k", name: "Kopi", items: [
    { id: "kopi", name: "Kopi Susu Gula Aren", description: null, price: 22000, imageUrl: null, badge: null, isAvailable: true, optionGroups: [
      { id: "g1", name: "Pilihan Suhu", isRequired: true, maxSelect: 1, options: [opt("dingin", "Dingin"), opt("panas", "Panas")] },
      { id: "g2", name: "Tambahan", isRequired: false, maxSelect: 2, options: [opt("shot", "Extra Shot", 5000)] }] },
    { id: "pisang", name: "Pisang Goreng Keju", description: null, price: 18000, imageUrl: null, badge: null, isAvailable: true, optionGroups: [] },
  ] }],
};

async function main() {
  const { render, screen, fireEvent, within, cleanup, waitFor } = await import("@testing-library/react");
  const { OrderView } = await import("../src/app/[slug]/pesanan/order-view");
  const { CartProvider } = await import("../src/app/[slug]/cart-context");
  const { buildCatalog, reconcile, viewTotals, buildLine, defaultSelection, toggleOption } = await import("../src/lib/cart");
  const catalog = buildCatalog(menu);
  const kopi = menu.categories[0].items[0], pisang = menu.categories[0].items[1];

  // ---- logika reconcile ----
  const withShot = toggleOption(kopi, defaultSelection(kopi), "g2", "shot");
  const lineKopi = buildLine(kopi, withShot, 1, "sedikit es");
  const linePisang = buildLine(pisang, {}, 2, "");
  ok("reconcile: harga terkini 27.000 + 2x18.000 = 63.000", viewTotals(reconcile([lineKopi, linePisang], catalog)).total === 63000);
  const stale = { ...lineKopi, unitPrice: 1000 };
  ok("reconcile: harga basi di keranjang diabaikan (pakai harga menu)", reconcile([stale], catalog)[0].currentUnit === 27000);
  const soldOut = buildCatalog({ ...menu, categories: [{ ...menu.categories[0], items: [{ ...kopi, isAvailable: false }, pisang] }] });
  ok("reconcile: menu habis ditandai", reconcile([lineKopi], soldOut)[0].problem === "unavailable");
  ok("reconcile: menu dihapus ditandai gone", reconcile([{ ...lineKopi, itemId: "hilang" }], catalog)[0].problem === "gone");
  ok("reconcile: opsi hilang ditandai changed", reconcile([{ ...lineKopi, optionIds: ["shot", "tidak-ada"] }], catalog)[0].problem === "changed");

  const seed = (lines: unknown[]) => localStorage.setItem("mejaqr-cart:kopi-senja", JSON.stringify(lines));
  const calls: unknown[] = [];
  const okSubmit = async (input: unknown) => { calls.push(input); return { ok: true as const, orderId: "11111111-1111-4111-8111-111111111111", code: "A-023", subtotal: 63000 }; };
  const mount = (props: Partial<React.ComponentProps<typeof OrderView>> = {}) =>
    render(<CartProvider slug="kopi-senja"><OrderView slug="kopi-senja" cafeName="Kopi Senja" logoUrl={null} tableNumber="07" token="tok07" catalog={catalog} submit={okSubmit} {...props} /></CartProvider>);

  // ---- keranjang kosong ----
  mount();
  ok("kosong: tampil 'Pesanan masih kosong'", !!screen.queryByText("Pesanan masih kosong"));
  ok("kosong: tombol kirim tidak ada", screen.queryByRole("button", { name: /Kirim Pesanan/ }) === null);
  cleanup();

  // ---- keranjang berisi ----
  seed([lineKopi, linePisang]);
  mount();
  await waitFor(() => screen.getByText("Kopi Susu Gula Aren"));
  ok("judul memuat nomor meja", !!screen.queryByText(/Pesanan Meja 07/));
  ok("opsi & catatan tampil", !!screen.queryByText("Dingin · Extra Shot") && !!screen.queryByText("Catatan: sedikit es"));
  ok("total 63.000 di tombol kirim", screen.getByRole("button", { name: /Kirim Pesanan/ }).textContent?.includes("Rp 63.000") === true);

  fireEvent.click(screen.getByRole("button", { name: "Tambah Pisang Goreng Keju" }));
  ok("tambah jumlah pisang: total 81.000", screen.getByRole("button", { name: /Kirim Pesanan/ }).textContent?.includes("Rp 81.000") === true);
  fireEvent.click(screen.getByRole("button", { name: "Kurangi Pisang Goreng Keju" }));
  fireEvent.click(screen.getByRole("button", { name: "Hapus Kopi Susu Gula Aren" }));
  ok("hapus kopi: tinggal pisang 2x = 36.000", screen.getByRole("button", { name: /Kirim Pesanan/ }).textContent?.includes("Rp 36.000") === true);
  ok("keranjang tersimpan setelah perubahan", JSON.parse(localStorage.getItem("mejaqr-cart:kopi-senja")!).length === 1);

  // ---- kirim ----
  fireEvent.change(screen.getByLabelText(/Nama Pemesan/), { target: { value: "Budi" } });
  fireEvent.click(screen.getByRole("button", { name: /Kirim Pesanan/ }));
  await waitFor(() => screen.getByTestId("order-code"));
  ok("sukses: kode antrian A-023 tampil", screen.getByTestId("order-code").textContent === "A-023");
  const sent = calls[0] as { token: string; customerName: string; lines: { itemId: string; qty: number }[] };
  ok("payload: token & nama dikirim, tanpa harga", sent.token === "tok07" && sent.customerName === "Budi" && !JSON.stringify(sent).includes("price") && !JSON.stringify(sent).includes("unitPrice"));
  ok("payload: 1 baris pisang x2", sent.lines.length === 1 && sent.lines[0].itemId === "pisang" && sent.lines[0].qty === 2);
  await waitFor(() => { if (localStorage.getItem("mejaqr-cart:kopi-senja") !== null) throw new Error("belum"); });
  ok("keranjang dikosongkan setelah sukses", localStorage.getItem("mejaqr-cart:kopi-senja") === null);
  ok("riwayat pesanan tersimpan untuk layar status", JSON.parse(localStorage.getItem("mejaqr-orders:kopi-senja")!)[0].code === "A-023");
  cleanup(); localStorage.clear();

  // ---- gagal dari server: pesan tampil, keranjang utuh, bisa coba lagi ----
  seed([linePisang]);
  mount({ submit: async () => ({ ok: false as const, message: "Terlalu banyak pesanan dari meja ini. Tunggu sebentar lalu coba lagi." }) });
  await waitFor(() => screen.getByText("Pisang Goreng Keju"));
  fireEvent.click(screen.getByRole("button", { name: /Kirim Pesanan/ }));
  await waitFor(() => screen.getByText(/Terlalu banyak pesanan/));
  ok("gagal: pesan error tampil", true);
  ok("gagal: keranjang tetap utuh", JSON.parse(localStorage.getItem("mejaqr-cart:kopi-senja")!).length === 1);
  // tombol kembali aktif sesaat setelah pesan error tampil (status 'mengirim' dibersihkan React satu tick kemudian)
  await waitFor(() => { if ((screen.getByRole("button", { name: /Kirim Pesanan/ }) as HTMLButtonElement).disabled) throw new Error("masih terkunci"); });
  ok("gagal: tombol bisa dipakai lagi", true);
  cleanup(); localStorage.clear();

  // ---- kirim ganda: tombol terkunci saat proses ----
  let resolve!: () => void; let n = 0;
  const slow = () => { n++; return new Promise<{ ok: true; orderId: string; code: string; subtotal: number }>((r) => { resolve = () => r({ ok: true, orderId: "x", code: "A-001", subtotal: 18000 }); }); };
  seed([buildLine(pisang, {}, 1, "")]);
  mount({ submit: slow });
  await waitFor(() => screen.getByText("Pisang Goreng Keju"));
  const btn = screen.getByRole("button", { name: /Kirim Pesanan/ });
  fireEvent.click(btn);
  await waitFor(() => (screen.getByRole("button", { name: /Mengirim/ }) as HTMLButtonElement).disabled === true);
  fireEvent.click(screen.getByRole("button", { name: /Mengirim/ })); fireEvent.click(screen.getByRole("button", { name: /Mengirim/ }));
  ok("klik berulang saat mengirim hanya 1 permintaan", n === 1, `n=${n}`);
  resolve(); await waitFor(() => screen.getByTestId("order-code"));
  cleanup(); localStorage.clear();

  // ---- menu habis di keranjang: kirim diblokir ----
  seed([lineKopi]);
  mount({ catalog: soldOut });
  await waitFor(() => screen.getByText("Kopi Susu Gula Aren"));
  ok("menu habis: peringatan tampil", !!screen.queryByText(/Sedang habis/));
  ok("menu habis: tombol kirim nonaktif", (screen.getByRole("button", { name: /Kirim Pesanan/ }) as HTMLButtonElement).disabled === true);
  fireEvent.click(screen.getByRole("button", { name: "Hapus Kopi Susu Gula Aren" }));
  ok("setelah dihapus: keranjang kosong", !!screen.queryByText("Pesanan masih kosong"));
  cleanup(); localStorage.clear();

  // ---- tanpa token QR ----
  seed([linePisang]);
  mount({ token: null, tableNumber: null });
  await waitFor(() => screen.getByText("Pisang Goreng Keju"));
  ok("tanpa QR: peringatan & tombol kirim nonaktif", !!screen.queryByText(/QR meja tidak terbaca/) && (screen.getByRole("button", { name: /Kirim Pesanan/ }) as HTMLButtonElement).disabled === true);
  void within;

  console.log(fail === 0 ? "\nSEMUA LULUS" : `\n${fail} GAGAL`);
  process.exit(fail === 0 ? 0 : 1);
}
main().catch((e) => { console.error(e); process.exit(1); });

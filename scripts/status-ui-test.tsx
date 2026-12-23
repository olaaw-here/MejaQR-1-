// Uji layar status pesanan (tiket digital): polling, tahapan, kondisi akhir.  npm run test:ui
import "./jsdom-setup";
import type { OrderProgress, OrderSnapshot } from "../src/lib/orders";
import type { CafeMenu } from "../src/lib/menu";

let fail = 0;
const ok = (name: string, cond: boolean, extra = "") => { console.log(`${cond ? "PASS" : "FAIL"}  ${name}${extra ? "  " + extra : ""}`); if (!cond) fail++; };

const ID = "11111111-1111-4111-8111-111111111111";
const snap = (over: Partial<OrderSnapshot> = {}): OrderSnapshot => ({
  id: ID, code: "A-023", cafeSlug: "kopi-senja", cafeName: "Kopi Senja", cafeLogoUrl: null, tableNumber: "07", customerName: "Budi", subtotal: 45000,
  status: "received", paymentStatus: "unpaid", times: { received: "15.42", preparing: null, ready: null },
  items: [
    { name: "Kopi Susu Gula Aren", quantity: 1, unitPrice: 27000, options: ["Dingin", "Normal", "Extra Shot"], note: "sedikit es" },
    { name: "Pisang Goreng Keju", quantity: 1, unitPrice: 18000, options: [], note: null },
  ],
  ...over,
});
const prog = (status: OrderProgress["status"], times: Partial<OrderProgress["times"]> = {}, paymentStatus: "unpaid" | "paid" = "unpaid"): OrderProgress =>
  ({ status, paymentStatus, times: { received: "15.42", preparing: null, ready: null, ...times } });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const { render, screen, waitFor, cleanup, within } = await import("@testing-library/react");
  const { StatusView } = await import("../src/app/[slug]/status/[orderId]/status-view");
  const { pickRecentOrder } = await import("../src/lib/recent-order");
  const text = (id: string) => screen.getByTestId(id).textContent;
  let vibrated = 0;
  Object.defineProperty(navigator, "vibrate", { value: () => { vibrated++; return true; }, configurable: true });

  // ---- tampilan awal ----
  render(<StatusView snapshot={snap()} token="tok07" poll={async () => null} pollMs={10_000} />);
  ok("kode antrean A-023", text("queue-code") === "A-023");
  ok("headline diterima", text("headline") === "Pesanan Diterima Barista");
  ok("Langkah 1 dari 3", !!screen.queryByText("Langkah 1 dari 3"));
  ok("waktu pesan 15.42 WIB & nama pemesan", !!screen.queryByText("Waktu pesan: 15.42 WIB") && !!screen.queryByText("Atas nama Budi"));
  ok("ringkasan: item, opsi, catatan, total", !!screen.queryByText("1x Kopi Susu Gula Aren") && !!screen.queryByText("Dingin · Normal · Extra Shot") && !!screen.queryByText("Catatan: sedikit es") && screen.getAllByText("Rp 45.000").length >= 2);
  ok("info bayar di kasir", !!screen.queryByText(/Pembayaran di kasir saat pengambilan/));
  const steps = within(screen.getByLabelText("Perjalanan pesanan")).getAllByRole("listitem");
  ok("stepper: langkah 1 aktif (aria-current)", steps[0].getAttribute("aria-current") === "step" && steps[1].getAttribute("aria-current") === null);
  ok("tautan 'Pesan Menu Lainnya' membawa token meja", screen.getByRole("link", { name: /Pesan Menu Lainnya/ }).getAttribute("href") === "/kopi-senja?t=tok07");
  ok("tautan kembali ke menu", screen.getByRole("link", { name: /Menu Utama/ }).getAttribute("href") === "/kopi-senja?t=tok07");
  cleanup();

  // ---- polling: received -> preparing -> ready -> completed (berhenti) ----
  const seq = [prog("preparing", { preparing: "15.44" }), prog("ready", { preparing: "15.44", ready: "15.51" }), prog("completed", { preparing: "15.44", ready: "15.51" })];
  let calls = 0;
  const original = document.title;
  render(<StatusView snapshot={snap()} token={null} poll={async () => seq[Math.min(calls++, seq.length - 1)]} pollMs={15} />);
  await waitFor(() => { if (text("headline") !== "Sedang Diracik") throw new Error("belum"); });
  ok("poll 1: Sedang Diracik, Langkah 2 dari 3, jam diracik 15.44", !!screen.queryByText("Langkah 2 dari 3") && !!screen.queryByText("15.44"));
  await waitFor(() => { if (text("headline") !== "Siap Diambil!") throw new Error("belum"); });
  ok("poll 2: Siap Diambil!, tab 'Siap Diambil' aktif", !!screen.queryByText("Ambil pesanan di counter dan bayar di kasir.") && !!screen.queryByText("Langkah 3 dari 3"));
  ok("judul tab berubah & getar tepat sekali", document.title === "Siap diambil · A-023" && vibrated === 1, `title=${document.title} vibrated=${vibrated}`);
  ok("tanpa token: tautan menu polos", screen.getByRole("link", { name: /Menu Utama/ }).getAttribute("href") === "/kopi-senja");
  await waitFor(() => { if (text("headline") !== "Pesanan Selesai") throw new Error("belum"); });
  const after = calls; await sleep(120);
  ok("selesai: polling berhenti", calls === after, `before=${after} after=${calls}`);
  ok("judul tab dipulihkan setelah tidak siap", document.title === original);
  cleanup();

  // ---- jaringan bermasalah: tidak crash, status tetap, pulih saat jaringan kembali ----
  let n = 0;
  render(<StatusView snapshot={snap({ status: "preparing" })} token="t" poll={async () => { n++; if (n <= 2) throw new Error("offline"); return prog("ready", { ready: "16.00" }); }} pollMs={10} />);
  ok("awal 'preparing'", text("headline") === "Sedang Diracik");
  await sleep(35);
  ok("saat error status tetap & tidak crash", text("headline") === "Sedang Diracik");
  await waitFor(() => { if (text("headline") !== "Siap Diambil!") throw new Error("belum"); }, { timeout: 2000 });
  ok("jaringan pulih: status ter-update", true);
  cleanup();

  // ---- dibatalkan / sudah dibayar ----
  render(<StatusView snapshot={snap({ status: "cancelled" })} token="t" poll={async () => null} />);
  ok("batal: headline & tanpa stepper", text("headline") === "Pesanan Dibatalkan" && screen.queryByLabelText("Perjalanan pesanan") === null);
  ok("batal: tidak ada tagihan", !!screen.queryByText("Pesanan dibatalkan, tidak ada tagihan."));
  cleanup();
  render(<StatusView snapshot={snap({ status: "completed", paymentStatus: "paid" })} token="t" poll={async () => null} />);
  ok("lunas: info pembayaran diterima", !!screen.queryByText(/Pembayaran sudah diterima/));
  cleanup();

  // ---- pesanan terakhir di perangkat ----
  const now = Date.now();
  const mk = (o: object[]) => JSON.stringify(o);
  ok("recent: valid", pickRecentOrder(mk([{ id: ID, code: "A-023", at: now - 1000 }]), now)?.code === "A-023");
  ok("recent: kedaluwarsa (>3 jam) diabaikan", pickRecentOrder(mk([{ id: ID, code: "A-023", at: now - 4 * 3600_000 }]), now) === null);
  ok("recent: id bukan UUID ditolak", pickRecentOrder(mk([{ id: "../../x", code: "A-023", at: now }]), now) === null);
  ok("recent: kode aneh ditolak", pickRecentOrder(mk([{ id: ID, code: "<script>", at: now }]), now) === null);
  ok("recent: JSON rusak / null aman", pickRecentOrder("{rusak", now) === null && pickRecentOrder(null, now) === null && pickRecentOrder("{}", now) === null);
  ok("recent: waktu di masa depan ditolak", pickRecentOrder(mk([{ id: ID, code: "A-023", at: now + 3600_000 }]), now) === null);
  ok("recent: ambil yang valid pertama", pickRecentOrder(mk([{ id: "x", code: "A-1", at: now }, { id: ID, code: "A-024", at: now }]), now)?.code === "A-024");

  // ---- pintasan di halaman menu ----
  const { MenuView } = await import("../src/app/[slug]/menu-view");
  const { CartProvider } = await import("../src/app/[slug]/cart-context");
  const menu: CafeMenu = { cafe: { id: "c", name: "Kopi Senja", slug: "kopi-senja", logoUrl: null, primaryColor: "#B4491F" }, categories: [] };
  const mount = () => render(<CartProvider slug="kopi-senja"><MenuView menu={menu} tableNumber="07" token="tok07" /></CartProvider>);
  localStorage.clear(); mount();
  ok("menu: tanpa pesanan tidak ada pintasan", screen.queryByText(/lihat status/) === null);
  cleanup();
  localStorage.setItem("mejaqr-orders:kopi-senja", mk([{ id: ID, code: "A-023", at: Date.now() }]));
  mount();
  ok("menu: pintasan 'Pesanan A-023 · lihat status'", !!screen.queryByText(/lihat status/));
  ok("menu: pintasan menuju tiket", screen.getByRole("link", { name: /lihat status/ }).getAttribute("href") === `/kopi-senja/status/${ID}?t=tok07`);
  cleanup(); localStorage.clear();

  console.log(fail === 0 ? "\nSEMUA LULUS" : `\n${fail} GAGAL`);
  process.exit(fail === 0 ? 0 : 1);
}
main().catch((e) => { console.error(e); process.exit(1); });

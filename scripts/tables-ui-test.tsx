// Uji layar Meja & QR (tanpa browser/database).  npm run test:ui
import "./jsdom-setup";
import type { AdminTable } from "../src/lib/admin-tables";
import type { TableResult } from "../src/lib/admin-tables-run";

let fail = 0;
const ok = (name: string, cond: boolean, extra = "") => { console.log(`${cond ? "PASS" : "FAIL"}  ${name}${extra ? "  " + extra : ""}`); if (!cond) fail++; };
const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const tok = (n: number) => String(n).repeat(32).slice(0, 32);
const tbl = (n: number, label: string, over: Partial<AdminTable> = {}): AdminTable => ({ id: U(n), tableNumber: label, qrToken: tok(n), isActive: true, orderCount: n, ...over });

async function main() {
  const { render, screen, fireEvent, waitFor, cleanup, within } = await import("@testing-library/react");
  const { TablesManager } = await import("../src/app/admin/meja/tables-manager");

  function makeApi() {
    const st = { data: [tbl(1, "01"), tbl(2, "02", { isActive: false }), tbl(3, "03")], calls: [] as string[], failNext: null as null | string };
    const done = async (label: string, mutate: () => void): Promise<TableResult> => {
      st.calls.push(label);
      if (st.failNext) { const message = st.failNext; st.failNext = null; return { ok: false, message }; }
      mutate(); return { ok: true, data: structuredClone(st.data) };
    };
    const api = {
      createTables: (labels: string[]) => done(`create:${labels.join(",")}`, () => { st.data = [...st.data, ...labels.map((l, i) => tbl(10 + st.data.length + i, l, { orderCount: 0 }))]; }),
      renameTable: (id: string, l: string) => done(`rename:${id.slice(-1)}:${l}`, () => { st.data = st.data.map((t) => t.id === id ? { ...t, tableNumber: l } : t); }),
      toggleTable: (id: string, a: boolean) => done(`toggle:${id.slice(-1)}:${a}`, () => { st.data = st.data.map((t) => t.id === id ? { ...t, isActive: a } : t); }),
      newTableToken: (id: string) => done(`token:${id.slice(-1)}`, () => { st.data = st.data.map((t) => t.id === id ? { ...t, qrToken: "f".repeat(32) } : t); }),
      removeTable: (id: string) => done(`remove:${id.slice(-1)}`, () => { st.data = st.data.filter((t) => t.id !== id); }),
    };
    return { st, api: api as any };
  }
  const downloads: { url: string; cafeName: string; label: string }[] = [];
  const mount = (baseUrl = "https://menu.kopisenja.id", m = makeApi()) => ({ m, ...render(<TablesManager cafeName="Kopi Senja" slug="kopi-senja" userName="Pak Budi" baseUrl={baseUrl} initial={structuredClone(m.st.data)} api={m.api} download={(p) => { downloads.push(p); }} />) });
  const card = (label: string) => within(screen.getByRole("listitem", { name: `Meja ${label}` }));

  let { m } = mount();
  ok("daftar meja dengan jumlah pesanan & status nonaktif", !!card("01").getByText("1 pesanan") && !!card("02").getByText("2 pesanan · nonaktif"));
  ok("tiap meja punya QR (svg berlabel)", !!screen.getByRole("img", { name: "QR Meja 01" }) && screen.getAllByRole("img").length === 3);
  ok("alamat tujuan QR ditampilkan, tanpa peringatan lokal", !!screen.queryByText("https://menu.kopisenja.id") && screen.queryByText(/hanya bisa dibuka di jaringanmu/) === null);
  ok("QR yang digambar berbeda untuk tiap token", (() => { const a = screen.getByRole("img", { name: "QR Meja 01" }).querySelector("path")!.getAttribute("d"); const b = screen.getByRole("img", { name: "QR Meja 03" }).querySelector("path")!.getAttribute("d"); return !!a && !!b && a !== b; })());
  ok("QR meja nonaktif dipudarkan", screen.getByRole("img", { name: "QR Meja 02" }).getAttribute("class")!.includes("opacity-40"));
  ok("tombol Cetak per meja menuju halaman cetak dengan id", card("03").getByRole("link", { name: "Cetak Meja 03" }).getAttribute("href") === `/admin/meja/cetak?id=${U(3)}`);
  ok("Cetak Semua QR membuka tab baru yang aman", (() => { const a = screen.getByRole("link", { name: /Cetak Semua QR/ }); return a.getAttribute("href") === "/admin/meja/cetak" && a.getAttribute("target") === "_blank" && a.getAttribute("rel") === "noopener"; })());

  fireEvent.click(card("01").getByRole("button", { name: "Unduh PNG Meja 01" }));
  ok("Unduh PNG: URL berisi alamat, slug, dan token meja", downloads[0].url === `https://menu.kopisenja.id/kopi-senja?t=${tok(1)}` && downloads[0].label === "01" && downloads[0].cafeName === "Kopi Senja");

  // tambah satu
  fireEvent.change(screen.getByLabelText("Nomor meja baru"), { target: { value: "A1" } });
  fireEvent.click(screen.getByRole("button", { name: "Tambah" }));
  await waitFor(() => screen.getByRole("listitem", { name: "Meja A1" }));
  ok("tambah satu meja: muncul & kolom dikosongkan", m.st.calls.includes("create:A1") && (screen.getByLabelText("Nomor meja baru") as HTMLInputElement).value === "");
  m.st.failNext = "Meja 01 sudah ada.";
  fireEvent.change(screen.getByLabelText("Nomor meja baru"), { target: { value: "01" } });
  fireEvent.click(screen.getByRole("button", { name: "Tambah" }));
  await waitFor(() => screen.getByRole("alert"));
  ok("duplikat: pesan dari server tampil, isian dipertahankan", screen.getByRole("alert").textContent === "Meja 01 sudah ada." && (screen.getByLabelText("Nomor meja baru") as HTMLInputElement).value === "01");

  // rentang
  fireEvent.change(screen.getByLabelText(/Dari/), { target: { value: "11" } });
  fireEvent.change(screen.getByLabelText(/Sampai/), { target: { value: "13" } });
  fireEvent.click(screen.getByRole("button", { name: "Tambah Rentang" }));
  await waitFor(() => screen.getByRole("listitem", { name: "Meja 13" }));
  ok("rentang 11-13 membuat 3 meja", m.st.calls.includes("create:11,12,13"));
  fireEvent.change(screen.getByLabelText(/Awalan/), { target: { value: "VIP" } });
  fireEvent.change(screen.getByLabelText(/Dari/), { target: { value: "1" } });
  fireEvent.change(screen.getByLabelText(/Sampai/), { target: { value: "2" } });
  fireEvent.click(screen.getByRole("button", { name: "Tambah Rentang" }));
  await waitFor(() => screen.getByRole("listitem", { name: "Meja VIP02" }));
  ok("rentang dengan awalan & angka diberi nol: VIP01, VIP02", m.st.calls.includes("create:VIP01,VIP02"));
  const before = m.st.calls.length;
  fireEvent.change(screen.getByLabelText(/Dari/), { target: { value: "9" } });
  fireEvent.change(screen.getByLabelText(/Sampai/), { target: { value: "3" } });
  fireEvent.click(screen.getByRole("button", { name: "Tambah Rentang" }));
  ok("rentang terbalik ditolak di browser (server tidak dipanggil)", !!screen.queryByText(/Angka akhir harus/) && m.st.calls.length === before);
  fireEvent.change(screen.getByLabelText(/Dari/), { target: { value: "1" } });
  fireEvent.change(screen.getByLabelText(/Sampai/), { target: { value: "99" } });
  fireEvent.click(screen.getByRole("button", { name: "Tambah Rentang" }));
  ok("rentang lebih dari 50 ditolak di browser", !!screen.queryByText(/Maksimal 50/) && m.st.calls.length === before);

  // aktif/nonaktif
  fireEvent.click(card("02").getByRole("switch", { name: "Aktif Meja 02" }));
  await waitFor(() => { if (card("02").getByRole("switch", { name: "Aktif Meja 02" }).getAttribute("aria-checked") !== "true") throw new Error("belum"); });
  ok("aktifkan meja nonaktif", m.st.calls.includes("toggle:2:true"));

  // ubah nomor
  fireEvent.click(card("03").getByRole("button", { name: "Lainnya Meja 03" }));
  fireEvent.click(screen.getByRole("menuitem", { name: "Ubah nomor" }));
  fireEvent.change(screen.getByLabelText("Nomor meja"), { target: { value: "30" } });
  fireEvent.click(screen.getByRole("button", { name: "Simpan" }));
  await waitFor(() => screen.getByRole("listitem", { name: "Meja 30" }));
  ok("ubah nomor: dialog menutup & daftar ter-update", m.st.calls.includes(`rename:3:30`) && screen.queryByRole("dialog") === null);

  // ganti QR (konfirmasi)
  fireEvent.click(card("01").getByRole("button", { name: "Lainnya Meja 01" }));
  fireEvent.click(screen.getByRole("menuitem", { name: "Ganti QR" }));
  ok("ganti QR: peringatan stiker lama mati, belum dipanggil", !!screen.queryByText(/langsung tidak berfungsi/) && !m.st.calls.some((c) => c.startsWith("token")));
  const oldPath = screen.getByRole("img", { name: "QR Meja 01" }).querySelector("path")!.getAttribute("d");
  fireEvent.click(screen.getByRole("button", { name: "Ya, ganti QR" }));
  await waitFor(() => { if (screen.queryByRole("dialog")) throw new Error("masih terbuka"); });
  ok("ganti QR: gambar QR berubah", m.st.calls.includes("token:1") && screen.getByRole("img", { name: "QR Meja 01" }).querySelector("path")!.getAttribute("d") !== oldPath);

  // hapus (ditolak server lalu berhasil)
  fireEvent.click(card("01").getByRole("button", { name: "Lainnya Meja 01" }));
  fireEvent.click(screen.getByRole("menuitem", { name: "Hapus" }));
  m.st.failNext = "Meja ini sudah punya riwayat pesanan, jadi tidak bisa dihapus. Nonaktifkan saja.";
  fireEvent.click(screen.getByRole("button", { name: "Ya, hapus" }));
  await waitFor(() => screen.getByRole("alert"));
  ok("hapus meja berriwayat ditolak: pesan jelas, meja tetap ada", screen.getByRole("alert").textContent!.includes("Nonaktifkan saja") && !!screen.queryByRole("listitem", { name: "Meja 01" }));
  fireEvent.click(card("01").getByRole("button", { name: "Lainnya Meja 01" }));
  fireEvent.click(screen.getByRole("menuitem", { name: "Hapus" }));
  fireEvent.click(screen.getByRole("button", { name: "Ya, hapus" }));
  await waitFor(() => { if (screen.queryByRole("listitem", { name: "Meja 01" })) throw new Error("masih ada"); });
  ok("hapus berhasil", m.st.calls.includes("remove:1"));
  cleanup();

  // peringatan alamat lokal
  mount("http://localhost:3000");
  ok("alamat localhost: peringatan jangan cetak", !!screen.queryByText(/hanya bisa dibuka di jaringanmu/));
  cleanup();
  mount("http://192.168.1.20:3000");
  ok("alamat jaringan privat juga diperingatkan", !!screen.queryByText(/hanya bisa dibuka di jaringanmu/));
  cleanup();

  // daftar kosong
  { const mm = makeApi(); mm.st.data = []; render(<TablesManager cafeName="K" slug="k" userName="U" baseUrl="https://x.id" initial={[]} api={mm.api} download={() => {}} />); }
  ok("tanpa meja: ajakan menambah", !!screen.queryByText(/Belum ada meja/));
  cleanup();

  console.log(fail === 0 ? "\nSEMUA LULUS" : `\n${fail} GAGAL`);
  process.exit(fail === 0 ? 0 : 1);
}
main().catch((e) => { console.error(e); process.exit(1); });

// Uji papan barista & form login (tanpa browser/database).  npm run test:ui
import "./jsdom-setup";
import type { BoardOrder } from "../src/lib/board";
import type { BoardResult } from "../src/app/admin/pesanan/actions";

let fail = 0;
const ok = (name: string, cond: boolean, extra = "") => { console.log(`${cond ? "PASS" : "FAIL"}  ${name}${extra ? "  " + extra : ""}`); if (!cond) fail++; };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const MIN = 60_000;

async function main() {
  const { render, screen, fireEvent, waitFor, cleanup, within } = await import("@testing-library/react");
  const { BoardView } = await import("../src/app/admin/pesanan/board-view");
  const { LoginForm } = await import("../src/app/admin/login/login-form");
  const board = await import("../src/lib/board");

  const now = Date.now();
  const order = (id: string, code: string, status: BoardOrder["status"], minAgo: number, over: Partial<BoardOrder> = {}): BoardOrder => ({
    id, code, status, tableNumber: "07", customerName: "Budi", note: null, subtotal: 45000, paymentStatus: "unpaid", paymentMethod: null,
    createdAt: now - minAgo * MIN, statusAt: now - minAgo * MIN,
    items: [{ name: "Kopi Susu Gula Aren", quantity: 1, unitPrice: 27000, options: ["Dingin", "Extra Shot"], note: "sedikit es" }, { name: "Pisang Goreng Keju", quantity: 1, unitPrice: 18000, options: [], note: null }],
    ...over,
  });

  // ---- helper murni ----
  // +30 detik: jam papan dibulatkan ke bawah per 15 detik, jadi beri jarak aman agar menit tidak bergeser
  const o1 = order("1", "A-023", "received", 2.5), o2 = order("2", "A-021", "preparing", 12.5), o3 = order("3", "A-019", "ready", 3.5);
  ok("isLate: received 2 mnt tidak, preparing 12 mnt ya", !board.isLate(o1, now) && board.isLate(o2, now) && !board.isLate(o3, now));
  ok("isLate: received 6 mnt ya", board.isLate(order("x", "A-1", "received", 6), now));
  ok("agoLabel", board.agoLabel(0) === "Baru saja" && board.agoLabel(5) === "5 mnt lalu");
  ok("groupByStatus memisahkan 3 kolom", (() => { const g = board.groupByStatus([o1, o2, o3]); return g.received.length === 1 && g.preparing.length === 1 && g.ready.length === 1; })());
  ok("newReceivedIds hanya yang baru & berstatus received", JSON.stringify(board.newReceivedIds(new Set(["1"]), [o1, order("9", "A-9", "received", 0), o2])) === JSON.stringify(["9"]));

  // ---- papan ----
  let polled = 0;
  const calls: string[] = [];
  let current: BoardOrder[] = [o1, o2, o3];
  const res = (orders: BoardOrder[], notice?: string): BoardResult => ({ ok: true, orders, now: Date.now(), notice });
  const api = {
    fetchBoard: async () => { polled++; return res(current); },
    advance: async (id: string, status: string) => { calls.push(`advance:${id}:${status}`); current = current.map((o) => o.id === id ? { ...o, status: status as BoardOrder["status"] } : o).filter((o) => o.status !== "completed" && o.status !== "cancelled"); return res(current); },
    pay: async (id: string, m: string) => { calls.push(`pay:${id}:${m}`); current = current.map((o) => o.id === id ? { ...o, paymentStatus: "paid" as const, paymentMethod: m } : o); return res(current); },
  };
  let chimes = 0;
  const mount = (over = {}) => render(<BoardView cafeName="Kopi Senja" timezone="Asia/Jakarta" userName="Pak Budi" initial={{ orders: current, now }} api={api} chime={() => { chimes++; }} pollMs={25} {...over} />);

  mount();
  ok("tiga kolom dengan jumlah 1/1/1", ["received", "preparing", "ready"].every((k) => screen.getByTestId(`count-${k}`).textContent === "1"));
  const c1 = within(screen.getByRole("listitem", { name: "Pesanan A-023" }));
  ok("kartu: kode, meja, nama, opsi, catatan, total", !!c1.getByText("A-023") && !!c1.getByText("Meja 07") && !!c1.getByText("Budi") && !!c1.getByText("Dingin · Extra Shot") && !!c1.getByText(/sedikit es/) && !!c1.getByText("Rp 45.000"));
  ok("badge: baru 2 mnt lalu", !!c1.getByText("2 mnt lalu"));
  ok("badge terlambat pada pesanan diracik 12 mnt", !!screen.getByRole("listitem", { name: "Pesanan A-021" }) && !!within(screen.getByRole("listitem", { name: "Pesanan A-021" })).getByText("Terlambat (12 mnt)"));
  ok("tombol aksi sesuai kolom", !!screen.getByRole("button", { name: "Proses Pesanan A-023" }) && !!screen.getByRole("button", { name: "Tandai Siap Saji A-021" }) && !!screen.getByRole("button", { name: "Selesai / Sudah Diambil A-019" }));
  ok("judul tab menampilkan jumlah pesanan baru", document.title === "(1) Barista · MejaQR", document.title);

  fireEvent.click(screen.getByRole("button", { name: "Proses Pesanan A-023" }));
  await waitFor(() => { if (screen.getByTestId("count-preparing").textContent !== "2") throw new Error("belum"); });
  ok("Proses Pesanan: pesanan pindah ke Diproses", calls.includes("advance:1:preparing") && screen.getByTestId("count-received").textContent === "0");
  ok("kolom kosong menampilkan 'Belum ada pesanan'", !!screen.queryAllByText("Belum ada pesanan").length);

  fireEvent.click(screen.getByRole("button", { name: "Selesai / Sudah Diambil A-019" }));
  await waitFor(() => { if (screen.getByTestId("count-ready").textContent !== "0") throw new Error("belum"); });
  ok("Selesai: kartu hilang dari papan", calls.includes("advance:3:completed"));

  // pembayaran
  fireEvent.click(screen.getByRole("button", { name: "Terima QRIS A-021" }));
  await waitFor(() => { if (!screen.queryByText("Lunas · QRIS")) throw new Error("belum"); });
  ok("bayar QRIS: label Lunas · QRIS & tombol bayar hilang", calls.includes("pay:2:qris") && screen.queryByRole("button", { name: "Terima QRIS A-021" }) === null);

  // batal dengan konfirmasi dua langkah
  fireEvent.click(screen.getByRole("button", { name: "Batalkan A-021" }));
  ok("batal: minta konfirmasi dulu, belum dipanggil", !!screen.queryByText("Batalkan pesanan ini?") && !calls.some((c) => c.endsWith(":cancelled")));
  fireEvent.click(screen.getByRole("button", { name: "Tidak" }));
  ok("batal: 'Tidak' membatalkan konfirmasi", screen.queryByText("Batalkan pesanan ini?") === null);
  fireEvent.click(screen.getByRole("button", { name: "Batalkan A-021" }));
  fireEvent.click(screen.getByRole("button", { name: "Ya, batalkan A-021" }));
  await waitFor(() => { if (calls.indexOf("advance:2:cancelled") < 0) throw new Error("belum"); });
  ok("batal: 'Ya' memanggil aksi cancelled", true);
  cleanup();

  // polling + bunyi pesanan baru
  current = [order("1", "A-023", "received", 1)];
  chimes = 0; polled = 0;
  mount();
  fireEvent.click(screen.getByRole("button", { name: /Bunyi mati/ }));
  ok("aktifkan bunyi: tombol aria-pressed & bunyi percobaan", screen.getByRole("button", { name: /Bunyi aktif/ }).getAttribute("aria-pressed") === "true" && chimes === 1);
  const before = chimes;
  await sleep(80);
  ok("polling berjalan, tanpa pesanan baru tidak berbunyi", polled >= 2 && chimes === before);
  current = [...current, order("7", "A-030", "received", 0, { customerName: null })];
  await waitFor(() => { if (!screen.queryByText("A-030")) throw new Error("belum"); });
  ok("pesanan baru muncul otomatis, bunyi tepat sekali", chimes === before + 1 && screen.getByTestId("count-received").textContent === "2", `chimes=${chimes}`);
  await sleep(80);
  ok("tidak berbunyi ulang untuk pesanan yang sama", chimes === before + 1);
  ok("pesanan tanpa nama: 'Tanpa nama'", !!screen.queryByText("Tanpa nama"));
  cleanup();

  // bunyi mati: tidak berbunyi
  current = [order("1", "A-023", "received", 1)]; chimes = 0;
  mount(); await sleep(30);
  current = [...current, order("8", "A-031", "received", 0)];
  await waitFor(() => { if (!screen.queryByText("A-031")) throw new Error("belum"); });
  ok("bunyi dimatikan: pesanan baru tidak berbunyi", chimes === 0);
  cleanup();

  // gagal jaringan/ server: pesan, papan tetap, pulih
  let n = 0;
  current = [order("1", "A-023", "received", 1)];
  mount({ api: { ...api, fetchBoard: async (): Promise<BoardResult> => { n++; if (n === 1) return { ok: false, message: "Gagal memuat pesanan. Mencoba lagi…" }; if (n === 2) throw new Error("offline"); return res(current); } }, pollMs: 15 });
  await waitFor(() => screen.getByText(/Gagal memuat pesanan/));
  ok("gagal muat: pesan tampil, kartu lama tetap", !!screen.queryByText("A-023"));
  await waitFor(() => { if (screen.queryByText(/Gagal memuat pesanan/)) throw new Error("masih ada"); }, { timeout: 2000 });
  ok("pulih otomatis: pesan hilang", true);
  cleanup();

  // pembaruan konflik: server mengembalikan notice
  mount({ api: { ...api, advance: async () => res([order("1", "A-023", "preparing", 1)], "Status pesanan sudah berubah. Data diperbarui.") } });
  fireEvent.click(screen.getByRole("button", { name: "Proses Pesanan A-023" }));
  await waitFor(() => screen.getByText("Status pesanan sudah berubah. Data diperbarui."));
  ok("konflik status: notice tampil", true);
  cleanup();

  // ---- login ----
  let submitted: FormData | null = null;
  render(<LoginForm action={async (_p, fd) => { submitted = fd; return { error: "Email atau password salah." }; }} />);
  ok("form login: field email & password, tombol Masuk", !!screen.getByLabelText("Email") && (screen.getByLabelText("Password") as HTMLInputElement).type === "password" && !!screen.getByRole("button", { name: "Masuk" }));
  ok("atribut autofill benar (username/current-password)", screen.getByLabelText("Email").getAttribute("autocomplete") === "username" && screen.getByLabelText("Password").getAttribute("autocomplete") === "current-password");
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "a@x.com" } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: "rahasia123" } });
  fireEvent.click(screen.getByRole("button", { name: "Masuk" }));
  await waitFor(() => screen.getByRole("alert"));
  ok("login gagal: pesan umum tampil", screen.getByRole("alert").textContent === "Email atau password salah.");
  ok("form mengirim email & password", (submitted as FormData | null)?.get("email") === "a@x.com" && (submitted as FormData | null)?.get("password") === "rahasia123");
  cleanup();

  console.log(fail === 0 ? "\nSEMUA LULUS" : `\n${fail} GAGAL`);
  process.exit(fail === 0 ? 0 : 1);
}
main().catch((e) => { console.error(e); process.exit(1); });

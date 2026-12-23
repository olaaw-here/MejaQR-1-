// Memastikan QR yang kita gambar benar-benar bisa DIBACA scanner (decode ulang dari piksel).  npm run test:qr
import { PNG } from "pngjs";
import jsQR from "jsqr";
import { cookieSecure } from "../src/lib/session-token";
import { buildMenuUrl, isLocalBase, qrGrid, qrPath, resolveBaseUrl, QUIET_ZONE } from "../src/lib/qr";

let fail = 0;
const ok = (name: string, cond: boolean, extra = "") => { console.log(`${cond ? "PASS" : "FAIL"}  ${name}${extra ? "  " + extra : ""}`); if (!cond) fail++; };

function decode(grid: boolean[][], scale = 8): string | null {
  const size = (grid.length + QUIET_ZONE * 2) * scale;
  const png = new PNG({ width: size, height: size });
  png.data.fill(255);
  grid.forEach((row, r) => row.forEach((on, c) => {
    if (!on) return;
    for (let y = 0; y < scale; y++) for (let x = 0; x < scale; x++) {
      const i = ((((r + QUIET_ZONE) * scale + y) * size) + (c + QUIET_ZONE) * scale + x) * 4;
      png.data[i] = png.data[i + 1] = png.data[i + 2] = 0; png.data[i + 3] = 255;
    }
  }));
  return jsQR(new Uint8ClampedArray(png.data), size, size)?.data ?? null;
}

const token = "a31390b7c1e84f0d9a2b6c3d4e5f6071";
const url = buildMenuUrl("https://menu.kopisenja.id/", "kopi-senja", token);
ok("URL QR: tanpa garis miring ganda, token di query", url === `https://menu.kopisenja.id/kopi-senja?t=${token}`, url);
ok("URL QR: karakter khusus di-encode", buildMenuUrl("https://x.id", "a b", "t&x=1") === "https://x.id/a%20b?t=t%26x%3D1");
ok("QR URL produksi terbaca scanner & isinya persis sama", decode(qrGrid(url)) === url);
const long = buildMenuUrl("https://nama-domain-yang-cukup-panjang-untuk-uji.example.co.id", "kedai-kopi-dan-roti-bakar-senja", "f".repeat(64));
ok("QR URL panjang (token 64 karakter) tetap terbaca", decode(qrGrid(long)) === long);
for (let i = 0; i < 25; i++) {
  const u = buildMenuUrl("https://menu.kopisenja.id", "kopi-senja", Array.from({ length: 32 }, () => "0123456789abcdef"[Math.floor(Math.random() * 16)]).join(""));
  if (decode(qrGrid(u)) !== u) { ok(`QR acak #${i} terbaca`, false, u); break; }
  if (i === 24) ok("25 QR dengan token acak semuanya terbaca", true);
}
const g = qrGrid(url);
const { size, d } = qrPath(g);
const dark = g.flat().filter(Boolean).length;
ok("path SVG: jumlah modul gelap sama dengan matriks", (d.match(/M/g) ?? []).length === dark && size === g.length + 8);
ok("path SVG: tanpa karakter berbahaya (hanya perintah path)", /^[Mhvz0-9\s-]*$/.test(d));

ok("alamat lokal terdeteksi", isLocalBase("http://localhost:3000") && isLocalBase("http://192.168.1.5:3000") && isLocalBase("http://10.0.0.2") && isLocalBase("http://172.20.1.1") && isLocalBase("bukan url"));
ok("alamat publik tidak dianggap lokal", !isLocalBase("https://menu.kopisenja.id") && !isLocalBase("https://abc.vercel.app"));
ok("resolveBaseUrl: APP_BASE_URL menang", resolveBaseUrl({ env: "https://menu.kopisenja.id/path", host: "evil.com" }) === "https://menu.kopisenja.id");
ok("resolveBaseUrl: dari header proxy (Vercel)", resolveBaseUrl({ forwardedHost: "mejaqr.vercel.app", forwardedProto: "https" }) === "https://mejaqr.vercel.app");
ok("resolveBaseUrl: localhost memakai http", resolveBaseUrl({ host: "localhost:3000" }) === "http://localhost:3000");
ok("resolveBaseUrl: host berbahaya ditolak", resolveBaseUrl({ host: "evil.com/\"><script>" }) === "http://localhost:3000" && resolveBaseUrl({ host: "a b" }) === "http://localhost:3000");
ok("resolveBaseUrl: env bukan http(s) diabaikan", resolveBaseUrl({ env: "javascript:alert(1)", host: "x.id" }) === "https://x.id");

const prod = { NODE_ENV: "production" };
ok("cookie: dev -> tidak secure", cookieSecure({ NODE_ENV: "development" }) === false);
ok("cookie: produksi tanpa APP_BASE_URL -> secure", cookieSecure(prod) === true);
ok("cookie: produksi + https -> secure", cookieSecure({ ...prod, APP_BASE_URL: "https://menu.kopisenja.id" }) === true);
ok("cookie: produksi + http://192.168.x.x (jaringan lokal) -> TIDAK secure agar login bisa", cookieSecure({ ...prod, APP_BASE_URL: "http://192.168.1.50:3000" }) === false);
ok("cookie: AUTH_COOKIE_SECURE=true mengalahkan http", cookieSecure({ ...prod, APP_BASE_URL: "http://192.168.1.50", AUTH_COOKIE_SECURE: "true" }) === true);
ok("cookie: AUTH_COOKIE_SECURE=false mengalahkan produksi", cookieSecure({ ...prod, AUTH_COOKIE_SECURE: "FALSE" }) === false);
ok("cookie: nilai aneh diabaikan", cookieSecure({ ...prod, AUTH_COOKIE_SECURE: "mungkin" }) === true);

console.log(fail === 0 ? "\nSEMUA LULUS" : `\n${fail} GAGAL`);
process.exit(fail === 0 ? 0 : 1);

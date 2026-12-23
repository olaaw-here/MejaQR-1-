import "./_env";
// Cadangan database ke berkas .sql:  npm run backup   (hasil di folder backup/, 30 berkas terakhir disimpan)
// Memakai pg_dump. Versi pg_dump harus SAMA atau LEBIH BARU daripada versi Postgres server (lihat Supabase > Database > Settings).
import { execFile } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, statSync, unlinkSync } from "node:fs";
import { join, resolve } from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);

function findPgDump(): string {
  if (process.env.PGDUMP_PATH && existsSync(process.env.PGDUMP_PATH)) return process.env.PGDUMP_PATH;
  if (process.platform !== "win32") return "pg_dump";
  for (const v of ["18", "17", "16", "15", "14"]) {
    const p = `C:\\Program Files\\PostgreSQL\\${v}\\bin\\pg_dump.exe`;
    if (existsSync(p)) return p;
  }
  return "pg_dump";
}

async function main() {
  const raw = process.env.DATABASE_URL;
  if (!raw) { console.error("DATABASE_URL belum diisi (.env.local atau .env)."); process.exit(1); }
  const u = new URL(raw);
  const db = decodeURIComponent(u.pathname.slice(1)) || "postgres";
  const outDir = resolve(process.cwd(), process.env.BACKUP_DIR || "backup");
  mkdirSync(outDir, { recursive: true });
  const t = new Date(), pad = (n: number) => String(n).padStart(2, "0");
  const file = join(outDir, `mejaqr-${t.getFullYear()}${pad(t.getMonth() + 1)}${pad(t.getDate())}-${pad(t.getHours())}${pad(t.getMinutes())}.sql`);

  // hanya schema public (data aplikasi); tanpa schema internal Supabase
  const args = ["-h", u.hostname, "-p", u.port || "5432", "-U", decodeURIComponent(u.username), "-d", db,
    "-n", "public", "--no-owner", "--no-privileges", "-f", file];
  const ssl = (process.env.DATABASE_SSL ?? "").toLowerCase();
  try {
    // kata sandi lewat variabel lingkungan, bukan argumen perintah (tidak terlihat di daftar proses)
    await run(findPgDump(), args, { env: { ...process.env, PGPASSWORD: decodeURIComponent(u.password), ...(ssl === "require" || ssl === "true" ? { PGSSLMODE: "require" } : {}) } });
  } catch (e) {
    const err = e as NodeJS.ErrnoException & { stderr?: string };
    if (err.code === "ENOENT") console.error("pg_dump tidak ditemukan. Pasang PostgreSQL client, lalu isi PGDUMP_PATH di .env, mis. C:\\Program Files\\PostgreSQL\\17\\bin\\pg_dump.exe");
    else console.error("Backup gagal:", (err.stderr || err.message).toString().trim());
    process.exit(1);
  }
  console.log(`Backup selesai: ${file} (${Math.round(statSync(file).size / 1024)} KB)`);

  const keep = Number(process.env.BACKUP_KEEP || 30);
  const all = readdirSync(outDir).filter((f) => f.startsWith("mejaqr-") && f.endsWith(".sql")).sort().reverse();
  for (const old of all.slice(keep)) unlinkSync(join(outDir, old));
}
main().catch((e) => { console.error(e); process.exit(1); });

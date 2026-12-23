import "./_env";
// Memastikan data TIDAK bisa diakses lewat API publik Supabase (peran anon/authenticated).  npm run test:rls
// Aman dijalankan di database produksi: hanya membaca, setiap percobaan dibatalkan (ROLLBACK).
import { getPool } from "../src/lib/db";

const TABLES = ["cafes", "users", "categories", "menu_items", "option_groups", "options", "tables", "orders", "order_items", "order_item_options", "order_status_logs", "order_counters"];
let fail = 0;
const ok = (name: string, cond: boolean, extra = "") => { console.log(`${cond ? "PASS" : "FAIL"}  ${name}${extra ? "  " + extra : ""}`); if (!cond) fail++; };

async function main() {
  const pool = getPool();

  const rls = await pool.query(`select relname, relrowsecurity from pg_class c join pg_namespace n on n.oid = c.relnamespace
                                where n.nspname = 'public' and c.relname = any($1)`, [TABLES]);
  const off = rls.rows.filter((r) => !r.relrowsecurity).map((r) => r.relname);
  ok(`RLS aktif di semua ${TABLES.length} tabel`, rls.rows.length === TABLES.length && off.length === 0, off.length ? "TANPA RLS: " + off.join(", ") : "");

  for (const role of ["anon", "authenticated"]) {
    const exists = await pool.query("select 1 from pg_roles where rolname = $1", [role]);
    if (!exists.rowCount) { console.log(`SKIP  peran ${role} tidak ada (Postgres biasa, bukan Supabase)`); continue; }
    let leaks = 0, tested = 0;
    for (const t of TABLES) {
      const c = await pool.connect();
      try {
        await c.query("BEGIN");
        try { await c.query(`SET LOCAL ROLE ${role}`); } catch (e) { console.log(`SKIP  tidak bisa berganti ke peran ${role}: ${(e as Error).message}`); break; }
        tested++;
        try {
          const r = await c.query(`select count(*)::int as n from public.${t}`);
          if (r.rows[0].n > 0) { leaks++; console.log(`  BOCOR: ${role} bisa membaca ${r.rows[0].n} baris dari ${t}`); }
        } catch { /* permission denied = benar */ }
      } finally { await c.query("ROLLBACK").catch(() => {}); c.release(); }
    }
    if (tested === TABLES.length) ok(`${role}: tidak bisa membaca data dari tabel mana pun`, leaks === 0);

    const c = await pool.connect();
    let wrote = false;
    try {
      await c.query("BEGIN"); await c.query(`SET LOCAL ROLE ${role}`);
      try { await c.query("insert into public.cafes (name, slug) values ('x', 'rls-uji')"); wrote = true; } catch { /* ditolak = benar */ }
    } catch { /* tidak bisa ganti peran */ } finally { await c.query("ROLLBACK").catch(() => {}); c.release(); }
    if (tested === TABLES.length) ok(`${role}: tidak bisa menulis data`, !wrote);
  }

  console.log(fail === 0 ? "\nSEMUA LULUS" : `\n${fail} GAGAL. Jalankan ulang db/schema.sql bagian KEAMANAN.`);
  await pool.end();
  process.exit(fail === 0 ? 0 : 1);
}
main().catch((e) => { console.error(e); process.exit(1); });

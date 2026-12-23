import { readFileSync } from "node:fs";
import { Pool, types, type PoolClient } from "pg";

// Hanya dipakai di server (Server Component, Server Action, skrip). Browser TIDAK pernah terhubung ke database:
// semua keamanan ditegakkan di kode server. Cocok untuk Supabase (lewat connection string Postgres) maupun Postgres biasa.

// COUNT(*) dan sejenisnya (int8) dikembalikan sebagai angka, bukan teks
types.setTypeParser(20, (v) => Number(v));

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Row = Record<string, any>;
export type RowDataPacket = Row; // alias agar kode lama tetap terbaca

declare global {
  var __mejaqrPool: Pool | undefined;
}

// SSL: DATABASE_SSL=require -> terenkripsi (cukup untuk Supabase pooler);
//      DATABASE_CA=/path/ca.crt -> terenkripsi + sertifikat server diverifikasi;
//      kosong/false -> tanpa SSL (Postgres lokal).
function sslConfig() {
  if (process.env.DATABASE_CA) return { ca: readFileSync(process.env.DATABASE_CA, "utf8"), rejectUnauthorized: true };
  const v = (process.env.DATABASE_SSL ?? "").trim().toLowerCase();
  if (v === "require" || v === "true") return { rejectUnauthorized: false };
  return undefined;
}

function createPool(): Pool {
  const raw = process.env.DATABASE_URL;
  if (!raw) throw new Error("DATABASE_URL belum diisi");
  const u = new URL(raw);
  if (u.protocol !== "postgres:" && u.protocol !== "postgresql:") {
    throw new Error("DATABASE_URL harus berawalan postgresql:// (connection string dari Supabase)");
  }
  return new Pool({
    host: u.hostname,
    port: Number(u.port || 5432),
    user: decodeURIComponent(u.username),
    password: decodeURIComponent(u.password),
    database: decodeURIComponent(u.pathname.slice(1)) || "postgres",
    ssl: sslConfig(),
    max: 5, // kecil: serverless membuka banyak instans, jangan menghabiskan batas koneksi pooler
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
  });
}

export function getPool(): Pool {
  return (globalThis.__mejaqrPool ??= createPool()); // singleton: aman terhadap hot-reload saat dev
}

// Kode memakai tanda tanya (?) sebagai penampung nilai; diubah menjadi $1, $2, ... untuk Postgres.
// Nilai SELALU dikirim terpisah dari teks SQL (tidak pernah digabung ke dalam string).
export function toPg(sql: string): string {
  let i = 0;
  return sql.replace(/\?/g, () => `$${++i}`);
}

export async function query<T extends Row = Row>(sql: string, params: unknown[] = []): Promise<T[]> {
  const res = await getPool().query(toPg(sql), params as unknown[]);
  return res.rows as T[];
}

// Menjalankan INSERT/UPDATE/DELETE; mengembalikan jumlah baris yang terpengaruh
export async function exec(sql: string, params: unknown[] = []): Promise<number> {
  const res = await getPool().query(toPg(sql), params as unknown[]);
  return res.rowCount ?? 0;
}

export type Tx = {
  query<T extends Row = Row>(sql: string, params?: unknown[]): Promise<T[]>;
  exec(sql: string, params?: unknown[]): Promise<number>;
};

function makeTx(client: PoolClient): Tx {
  return {
    async query<T extends Row = Row>(sql: string, params: unknown[] = []) { return (await client.query(toPg(sql), params)).rows as T[]; },
    async exec(sql: string, params: unknown[] = []) { return (await client.query(toPg(sql), params)).rowCount ?? 0; },
  };
}

export async function withTx<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const result = await fn(makeTx(client));
    await client.query("COMMIT");
    return result;
  } catch (e) {
    try { await client.query("ROLLBACK"); } catch { /* koneksi sudah putus */ }
    throw e;
  } finally {
    client.release();
  }
}

// INSERT banyak baris sekaligus: insertMany(tx, "order_items", ["id", "order_id"], [[a, b], [c, d]])
export async function insertMany(tx: Tx, table: string, columns: string[], rows: unknown[][]) {
  if (rows.length === 0) return;
  const values = rows.map((r) => `(${r.map(() => "?").join(", ")})`).join(", ");
  await tx.exec(`INSERT INTO ${table} (${columns.join(", ")}) VALUES ${values}`, rows.flat());
}

// Kode Postgres untuk pelanggaran UNIQUE
export const isUniqueViolation = (e: unknown) => (e as { code?: string })?.code === "23505";

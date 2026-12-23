// Memuat variabel lingkungan dari .env.local, atau .env jika .env.local tidak ada (Windows/Next.js memakai keduanya).
// Impor file ini PALING AWAL di setiap skrip. Nilai yang sudah ada di lingkungan tidak ditimpa.
import { existsSync } from "node:fs";
import { resolve } from "node:path";

for (const f of [".env.local", ".env"]) {
  const p = resolve(process.cwd(), f);
  if (existsSync(p)) { try { process.loadEnvFile(p); } catch { /* format salah: abaikan */ } }
}

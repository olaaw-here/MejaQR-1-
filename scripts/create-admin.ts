import "./_env";
import bcrypt from "bcryptjs";
import { randomUUID } from "node:crypto";
import { exec, getPool, isUniqueViolation, query } from "../src/lib/db";

// npm run create-admin -- email@kamu.com "PasswordKuat123" "Nama Pemilik" [slug-kafe]
async function main() {
  const [email, password, name, slug = "kopi-senja"] = process.argv.slice(2);
  if (!email || !password || !name) {
    console.error('Pemakaian: npm run create-admin -- email "password" "Nama" [slug-kafe]');
    process.exit(1);
  }
  if (password.length < 8) { console.error("Password minimal 8 karakter."); process.exit(1); }
  const cafes = await query("SELECT id FROM cafes WHERE slug = ?", [slug]);
  if (!cafes[0]) { console.error(`Kafe dengan slug "${slug}" tidak ditemukan. Sudah menjalankan db/seed.sql (atau membuat kafe)?`); process.exit(1); }
  const hash = await bcrypt.hash(password, 12);
  await exec(
    "INSERT INTO users (id, cafe_id, name, email, password_hash, role) VALUES (?, ?, ?, ?, ?, 'owner')",
    [randomUUID(), cafes[0].id, name, email.toLowerCase(), hash]);
  console.log(`Admin dibuat: ${email} (owner, ${slug})`);
  await getPool().end();
}
main().catch((e) => { console.error(isUniqueViolation(e) ? "Email sudah terdaftar." : e); process.exit(1); });

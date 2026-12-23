import bcrypt from "bcryptjs";
import { isUuid } from "./menu-validate";
import { verifySessionToken } from "./session-token";
export { SESSION_COOKIE, SESSION_HOURS, signSession, verifySessionToken } from "./session-token";
import { exec, query, type RowDataPacket } from "./db";

// ---------- Konfigurasi ----------
export const MAX_FAILED = 5;
export const LOCK_MINUTES = 15;
const DUMMY_HASH = "$2b$12$wwcqRbI13x7LcICaISiiqeTMYcDCm5b8iErrgZEBkyQTON5U2Xhsq";

// ---------- Pengguna ----------
export type StaffUser = { id: string; cafeId: string; name: string; email: string; role: "owner" | "staff" };

// Peran & kafe SELALU dibaca dari database (bukan dari token), jadi pencabutan akses langsung berlaku.
export async function getStaffById(id: string): Promise<StaffUser | null> {
  if (!isUuid(id)) return null;
  const rows = await query<RowDataPacket>("SELECT id, cafe_id, name, email, role FROM users WHERE id = ?", [id]);
  const u = rows[0];
  return u ? { id: u.id, cafeId: u.cafe_id, name: u.name, email: u.email, role: u.role } : null;
}

export async function getUserFromToken(token: string | undefined | null): Promise<StaffUser | null> {
  const id = await verifySessionToken(token);
  return id ? getStaffById(id) : null;
}

// ---------- Login dengan penguncian ----------
export type AuthResult = { ok: true; user: StaffUser } | { ok: false; reason: "invalid" | "locked" };

export async function authenticate(emailRaw: string, password: string): Promise<AuthResult> {
  const email = emailRaw.trim().toLowerCase();
  if (!email || email.length > 150 || !password || password.length > 200) return { ok: false, reason: "invalid" };

  const rows = await query<RowDataPacket>(
    "SELECT id, cafe_id, name, email, role, password_hash, locked_until FROM users WHERE lower(email) = ?", [email]);
  const u = rows[0];

  if (u?.locked_until && new Date(u.locked_until).getTime() > Date.now()) {
    return { ok: false, reason: "locked" };
  }

  // hash tiruan: tetap membandingkan password walau email tidak ada, agar waktu respons tidak membocorkan email terdaftar
  const hash = u?.password_hash ?? DUMMY_HASH;
  const match = await bcrypt.compare(password, hash);

  if (!u || !match) {
    if (u) {
      // naikkan hitungan gagal; kunci akun setelah MAX_FAILED kali
      await exec(
        `UPDATE users SET
           failed_logins = CASE WHEN failed_logins + 1 >= ? THEN 0 ELSE failed_logins + 1 END,
           locked_until  = CASE WHEN failed_logins + 1 >= ? THEN now() + make_interval(mins => ?) ELSE locked_until END
         WHERE id = ?`, [MAX_FAILED, MAX_FAILED, LOCK_MINUTES, u.id]);
    }
    return { ok: false, reason: "invalid" };
  }

  await exec("UPDATE users SET failed_logins = 0, locked_until = NULL WHERE id = ?", [u.id]);
  return { ok: true, user: { id: u.id, cafeId: u.cafe_id, name: u.name, email: u.email, role: u.role } };
}

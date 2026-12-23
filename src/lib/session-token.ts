import { SignJWT, jwtVerify } from "jose";

// Token sesi (JWT HS256). Modul ini hanya bergantung pada `jose` sehingga aman dipakai di proxy.ts.
export const SESSION_COOKIE = "mejaqr_session";
export const SESSION_HOURS = 12;

function secretKey(): Uint8Array {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) throw new Error("AUTH_SECRET belum diisi atau kurang dari 32 karakter");
  return new TextEncoder().encode(s);
}

export async function signSession(userId: string): Promise<string> {
  return new SignJWT({}).setProtectedHeader({ alg: "HS256" }).setSubject(userId)
    .setIssuedAt().setExpirationTime(`${SESSION_HOURS}h`).sign(secretKey());
}

export async function verifySessionToken(token: string | undefined | null): Promise<string | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey(), { algorithms: ["HS256"] });
    return typeof payload.sub === "string" ? payload.sub : null;
  } catch { return null; }
}

// Cookie bertanda `Secure` hanya diterima browser lewat HTTPS (atau localhost). Jika aplikasi dijalankan di jaringan
// lokal lewat http://192.168.x.x, cookie Secure DITOLAK dan login tidak pernah berhasil. Aturannya:
//   1. AUTH_COOKIE_SECURE=true/false menang jika diisi.
//   2. Bukan produksi (npm run dev): tidak secure.
//   3. APP_BASE_URL berawalan http:// (mode jaringan lokal): tidak secure.
//   4. Selain itu (produksi/HTTPS): secure.
export function cookieSecure(env: { NODE_ENV?: string; APP_BASE_URL?: string; AUTH_COOKIE_SECURE?: string }): boolean {
  const o = env.AUTH_COOKIE_SECURE?.trim().toLowerCase();
  if (o === "true") return true;
  if (o === "false") return false;
  if (env.NODE_ENV !== "production") return false;
  const base = env.APP_BASE_URL?.trim().toLowerCase();
  if (base && base.startsWith("http://")) return false;
  return true;
}

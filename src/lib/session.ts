import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, SESSION_HOURS, getUserFromToken, signSession, type StaffUser } from "./auth";
import { cookieSecure } from "./session-token";

// Hanya untuk kode server (Server Component, Server Action). Selalu panggil di setiap halaman/aksi admin:
// layout tidak dijalankan ulang saat berpindah halaman, jadi pengecekan tidak boleh hanya di layout.
export async function getSession(): Promise<StaffUser | null> {
  const store = await cookies();
  return getUserFromToken(store.get(SESSION_COOKIE)?.value);
}

export async function requireStaff(): Promise<StaffUser> {
  const user = await getSession();
  if (!user) redirect("/admin/login");
  return user;
}

export async function startSession(userId: string) {
  const store = await cookies();
  store.set(SESSION_COOKIE, await signSession(userId), {
    httpOnly: true,
    secure: cookieSecure(process.env),
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_HOURS * 3600,
  });
}

export async function endSession() {
  (await cookies()).delete(SESSION_COOKIE);
}

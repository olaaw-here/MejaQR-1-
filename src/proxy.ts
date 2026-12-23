import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/session-token";

// Gerbang pertama untuk /admin: memeriksa tanda tangan token (tanpa database) dan memberi redirect 307 yang benar.
// Ini BUKAN satu-satunya pengaman: setiap halaman & aksi admin tetap memanggil requireStaff() yang memeriksa database.
export async function proxy(req: NextRequest) {
  const valid = !!(await verifySessionToken(req.cookies.get(SESSION_COOKIE)?.value));
  const onLogin = req.nextUrl.pathname === "/admin/login";
  if (!valid && !onLogin) return NextResponse.redirect(new URL("/admin/login", req.url));
  if (valid && onLogin) return NextResponse.redirect(new URL("/admin/pesanan", req.url));
  return NextResponse.next();
}

export const config = { matcher: ["/admin", "/admin/:path*"] };

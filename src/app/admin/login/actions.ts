"use server";

import { redirect } from "next/navigation";
import { authenticate } from "@/lib/auth";
import { endSession, startSession } from "@/lib/session";

export type LoginState = { error: string | null };

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = formData.get("email");
  const password = formData.get("password");
  if (typeof email !== "string" || typeof password !== "string") return { error: "Isi email dan password." };

  let result;
  try {
    result = await authenticate(email, password);
  } catch (e) {
    console.error("login gagal:", e);
    return { error: "Tidak bisa masuk saat ini. Coba lagi sebentar lagi." };
  }
  if (!result.ok) {
    return { error: result.reason === "locked" ? "Terlalu banyak percobaan. Coba lagi dalam 15 menit." : "Email atau password salah." };
  }
  await startSession(result.user.id);
  redirect("/admin/pesanan"); // di luar try/catch: redirect bekerja dengan melempar
}

export async function logout() {
  await endSession();
  redirect("/admin/login");
}

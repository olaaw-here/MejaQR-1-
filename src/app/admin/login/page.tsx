import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getSession } from "@/lib/session";
import { LoginForm } from "./login-form";

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginLoader />
    </Suspense>
  );
}

async function LoginLoader() {
  await connection();
  if (await getSession()) redirect("/admin/pesanan"); // sudah masuk
  return <LoginForm />;
}

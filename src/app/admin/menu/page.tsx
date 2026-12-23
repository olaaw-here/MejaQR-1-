import { Suspense } from "react";
import { connection } from "next/server";
import { query, type RowDataPacket } from "@/lib/db";
import { listAdminMenu } from "@/lib/admin-menu";
import { requireStaff } from "@/lib/session";
import { MenuManager } from "./menu-manager";

export default function MenuAdminPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh animate-pulse bg-cream" aria-hidden />}>
      <MenuAdminLoader />
    </Suspense>
  );
}

async function MenuAdminLoader() {
  await connection();
  const user = await requireStaff();
  const [cafe] = await query<RowDataPacket>("SELECT name FROM cafes WHERE id = ?", [user.cafeId]);
  const initial = await listAdminMenu(user.cafeId);
  return <MenuManager cafeName={cafe.name} userName={user.name} canEdit={user.role === "owner"} initial={initial} />;
}

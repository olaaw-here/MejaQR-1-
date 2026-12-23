import { Suspense } from "react";
import { connection } from "next/server";
import { query, type RowDataPacket } from "@/lib/db";
import { listOrders } from "@/lib/orders";
import { boardSnapshot } from "@/lib/board";
import { requireStaff } from "@/lib/session";
import { BoardView } from "./board-view";

export default function BoardPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh animate-pulse bg-cream" aria-hidden />}>
      <BoardLoader />
    </Suspense>
  );
}

async function BoardLoader() {
  await connection();
  const user = await requireStaff(); // belum login -> diarahkan ke /admin/login
  const [cafe] = await query<RowDataPacket>("SELECT name, timezone FROM cafes WHERE id = ?", [user.cafeId]);
  const initial = boardSnapshot(await listOrders(user.cafeId));
  return <BoardView cafeName={cafe.name} timezone={cafe.timezone} userName={user.name} initial={initial} isOwner={user.role === "owner"} />;
}

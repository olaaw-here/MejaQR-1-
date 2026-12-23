import Link from "next/link";
import { LogoutIcon, UserIcon } from "./icons";
import { logout } from "@/app/admin/login/actions";

export function AdminNav({ current, showTables = false }: { current: "pesanan" | "menu" | "meja"; showTables?: boolean }) {
  const item = (href: string, label: string, key: "pesanan" | "menu" | "meja") => (
    <Link href={href} aria-current={current === key ? "page" : undefined}
      className={"rounded-full px-3.5 py-1.5 text-[13px] font-medium " + (current === key ? "bg-accent text-card" : "text-muted hover:bg-tile")}>
      {label}
    </Link>
  );
  return <nav aria-label="Menu admin" className="flex items-center gap-1">{item("/admin/pesanan", "Pesanan", "pesanan")}{item("/admin/menu", "Menu", "menu")}{showTables && item("/admin/meja", "Meja & QR", "meja")}</nav>;
}

export function LogoutButton({ userName }: { userName: string }) {
  return (
    <form action={logout}>
      <button type="submit" aria-label={`Keluar (${userName})`} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-card px-3 text-xs font-medium text-muted">
        <UserIcon className="h-4 w-4" /><span className="hidden sm:inline">{userName}</span><LogoutIcon className="h-4 w-4" />
      </button>
    </form>
  );
}

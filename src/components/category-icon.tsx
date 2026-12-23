import { CookieIcon, CupIcon, UtensilsIcon } from "./icons";

// Ikon placeholder saat menu belum punya foto
export function CategoryIcon({ categoryName, className }: { categoryName: string; className?: string }) {
  const n = categoryName.toLowerCase();
  const Icon = n.includes("kopi") ? CupIcon : n.includes("makan") ? UtensilsIcon : CookieIcon;
  return <Icon className={className} />;
}

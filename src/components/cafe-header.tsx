import { CupIcon } from "./icons";

export function CafeHeader({ name, logoUrl, tableNumber }: { name: string; logoUrl: string | null; tableNumber: string | null }) {
  return (
    <header className="flex h-14 items-center justify-between px-4">
      <div className="flex min-w-0 items-center gap-2">
        {logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logoUrl} alt="" className="h-7 w-7 shrink-0 rounded-full object-cover" />
        ) : (
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ink text-cream">
            <CupIcon className="h-[15px] w-[15px]" />
          </span>
        )}
        <span className="truncate font-serif text-[18px] font-semibold leading-none tracking-tight">{name}</span>
      </div>
      {tableNumber && (
        <span className="flex shrink-0 items-center gap-1.5 rounded-full border border-line bg-card px-2.5 py-1 text-[11px] font-medium uppercase tracking-wide">
          <span className="h-1.5 w-1.5 rounded-full bg-accent" />
          Meja {tableNumber}
        </span>
      )}
    </header>
  );
}

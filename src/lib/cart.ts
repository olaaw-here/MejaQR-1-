import type { MenuItem } from "./menu";

// Logika keranjang murni (tanpa React) agar mudah diuji. Harga di sini hanya untuk tampilan:
// server selalu menghitung ulang saat pesanan dikirim.
export type CartLine = {
  key: string; itemId: string; name: string;
  optionIds: string[]; optionNames: string[];
  unitPrice: number; qty: number; note: string;
};
export type Selection = Record<string, string[]>; // groupId -> optionId[]

export const MAX_QTY = 50;
export const MAX_NOTE = 200;

// Grup wajib pilih-satu otomatis memilih opsi pertama (Normal, Dingin), sesuai desain.
export function defaultSelection(item: MenuItem): Selection {
  const sel: Selection = {};
  for (const g of item.optionGroups) {
    if (g.isRequired && g.maxSelect === 1 && g.options[0]) sel[g.id] = [g.options[0].id];
  }
  return sel;
}

export function toggleOption(item: MenuItem, sel: Selection, groupId: string, optionId: string): Selection {
  const g = item.optionGroups.find((x) => x.id === groupId);
  if (!g || !g.options.some((o) => o.id === optionId)) return sel;
  const cur = sel[groupId] ?? [];
  if (g.maxSelect === 1) {
    if (cur[0] === optionId) return g.isRequired ? sel : { ...sel, [groupId]: [] };
    return { ...sel, [groupId]: [optionId] };
  }
  if (cur.includes(optionId)) return { ...sel, [groupId]: cur.filter((id) => id !== optionId) };
  if (cur.length >= g.maxSelect) return sel;
  return { ...sel, [groupId]: [...cur, optionId] };
}

export function missingRequired(item: MenuItem, sel: Selection): string[] {
  return item.optionGroups.filter((g) => g.isRequired && (sel[g.id]?.length ?? 0) === 0).map((g) => g.name);
}

function chosenOptions(item: MenuItem, sel: Selection) {
  return item.optionGroups.flatMap((g) => g.options.filter((o) => (sel[g.id] ?? []).includes(o.id)));
}

export function unitPrice(item: MenuItem, sel: Selection): number {
  return item.price + chosenOptions(item, sel).reduce((s, o) => s + o.extraPrice, 0);
}

export function buildLine(item: MenuItem, sel: Selection, qty: number, note: string): CartLine {
  const opts = chosenOptions(item, sel);
  const cleanNote = note.trim().slice(0, MAX_NOTE);
  const optionIds = opts.map((o) => o.id);
  return {
    key: [item.id, ...[...optionIds].sort(), cleanNote.toLowerCase()].join("|"),
    itemId: item.id, name: item.name, optionIds, optionNames: opts.map((o) => o.name),
    unitPrice: unitPrice(item, sel), qty: Math.min(Math.max(1, qty), MAX_QTY), note: cleanNote,
  };
}

export function addLine(lines: CartLine[], line: CartLine): CartLine[] {
  const i = lines.findIndex((l) => l.key === line.key);
  if (i === -1) return [...lines, line];
  return lines.map((l, idx) => (idx === i ? { ...l, qty: Math.min(l.qty + line.qty, MAX_QTY) } : l));
}

export function setLineQty(lines: CartLine[], key: string, qty: number): CartLine[] {
  if (qty <= 0) return lines.filter((l) => l.key !== key);
  return lines.map((l) => (l.key === key ? { ...l, qty: Math.min(qty, MAX_QTY) } : l));
}

export const removeLine = (lines: CartLine[], key: string) => lines.filter((l) => l.key !== key);

export function cartTotals(lines: CartLine[]) {
  return { count: lines.reduce((s, l) => s + l.qty, 0), total: lines.reduce((s, l) => s + l.unitPrice * l.qty, 0) };
}

// Validasi data dari localStorage (bisa rusak/diubah pengguna)
export function parseStoredCart(raw: unknown): CartLine[] {
  if (!Array.isArray(raw)) return [];
  const out: CartLine[] = [];
  for (const l of raw.slice(0, 30)) {
    if (!l || typeof l !== "object") continue;
    const x = l as Record<string, unknown>;
    const strs = (v: unknown) => Array.isArray(v) && v.every((s) => typeof s === "string");
    if (typeof x.key !== "string" || typeof x.itemId !== "string" || typeof x.name !== "string" || typeof x.note !== "string") continue;
    if (!strs(x.optionIds) || !strs(x.optionNames)) continue;
    if (!Number.isInteger(x.unitPrice) || (x.unitPrice as number) < 0) continue;
    if (!Number.isInteger(x.qty) || (x.qty as number) < 1 || (x.qty as number) > MAX_QTY) continue;
    out.push(x as unknown as CartLine);
  }
  return out;
}

// ---------- Mencocokkan keranjang dengan menu terbaru (harga/stok bisa berubah sejak item dimasukkan) ----------
import type { CafeMenu } from "./menu";

export type CatalogItem = { name: string; price: number; available: boolean; options: Record<string, { name: string; extra: number }> };
export type Catalog = Record<string, CatalogItem>;

export function buildCatalog(menu: CafeMenu): Catalog {
  const cat: Catalog = {};
  for (const c of menu.categories) {
    for (const i of c.items) {
      const options: CatalogItem["options"] = {};
      for (const g of i.optionGroups) for (const o of g.options) options[o.id] = { name: o.name, extra: o.extraPrice };
      cat[i.id] = { name: i.name, price: i.price, available: i.isAvailable, options };
    }
  }
  return cat;
}

export type LineProblem = "gone" | "unavailable" | "changed" | null;
export type ViewLine = CartLine & { problem: LineProblem; currentUnit: number };

export function reconcile(lines: CartLine[], catalog: Catalog): ViewLine[] {
  return lines.map((l) => {
    const item = catalog[l.itemId];
    if (!item) return { ...l, problem: "gone", currentUnit: l.unitPrice };
    if (!item.available) return { ...l, name: item.name, problem: "unavailable", currentUnit: l.unitPrice };
    if (!l.optionIds.every((id) => id in item.options)) return { ...l, name: item.name, problem: "changed", currentUnit: l.unitPrice };
    const extra = l.optionIds.reduce((s, id) => s + item.options[id].extra, 0);
    return { ...l, name: item.name, optionNames: l.optionIds.map((id) => item.options[id].name), problem: null, currentUnit: item.price + extra };
  });
}

export function viewTotals(lines: ViewLine[]) {
  return { count: lines.reduce((s, l) => s + l.qty, 0), total: lines.reduce((s, l) => s + l.currentUnit * l.qty, 0), hasProblem: lines.some((l) => l.problem !== null) };
}

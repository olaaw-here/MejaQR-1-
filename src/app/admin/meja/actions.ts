"use server";

import * as repo from "@/lib/admin-tables";
import { runTableAction, type TableResult } from "@/lib/admin-tables-run";
import { requireStaff } from "@/lib/session";

export type { TableResult };

export async function fetchTables(): Promise<TableResult> { return runTableAction(await requireStaff(), async () => {}); }
export async function createTables(labels: string[]): Promise<TableResult> {
  return runTableAction(await requireStaff(), (u) => repo.addTables(u.cafeId, Array.isArray(labels) ? labels.map(String) : []));
}
export async function renameTable(id: string, label: string): Promise<TableResult> {
  return runTableAction(await requireStaff(), (u) => repo.renameTable(u.cafeId, String(id), String(label)));
}
export async function toggleTable(id: string, active: boolean): Promise<TableResult> {
  return runTableAction(await requireStaff(), (u) => repo.setTableActive(u.cafeId, String(id), !!active));
}
export async function newTableToken(id: string): Promise<TableResult> {
  return runTableAction(await requireStaff(), (u) => repo.regenerateToken(u.cafeId, String(id)));
}
export async function removeTable(id: string): Promise<TableResult> {
  return runTableAction(await requireStaff(), (u) => repo.deleteTable(u.cafeId, String(id)));
}

import type { Request } from "express";
import { desc, sql } from "drizzle-orm";
import { db, auditLogTable } from "@workspace/db";
import { sha256 } from "./security";

type Severity = "info" | "warning" | "critical";
type Entry = typeof auditLogTable.$inferSelect;

const digest = (e: Omit<Entry, "id" | "hash">) =>
  sha256(JSON.stringify([e.prevHash, e.action, e.actor, e.severity, e.detail, e.ip, e.createdAt.toISOString()]));

/** Bitácora de solo inserción, encadenada por hash para detectar alteraciones. Sin PII de socios. */
export async function audit(req: Request, action: string, actor: string, detail: string, severity: Severity = "info"): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(724001)`);
    const [last] = await tx.select({ hash: auditLogTable.hash }).from(auditLogTable).orderBy(desc(auditLogTable.id)).limit(1);
    const entry = { action, actor, severity, detail: detail.slice(0, 500), ip: req.ip ?? "?", prevHash: last?.hash ?? "", createdAt: new Date() };
    await tx.insert(auditLogTable).values({ ...entry, hash: digest(entry) });
  });
}

export async function verifyAuditChain(): Promise<boolean> {
  const rows = await db.select().from(auditLogTable).orderBy(auditLogTable.id);
  let prev = "";
  for (const row of rows) {
    if (row.prevHash !== prev || row.hash !== digest(row)) return false;
    prev = row.hash;
  }
  return true;
}

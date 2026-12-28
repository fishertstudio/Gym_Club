import { eq } from "drizzle-orm";
import { db, membersTable, plansTable } from "@workspace/db";
import { siteConfig } from "../config/site";
import { clean, HttpError } from "./http";
import { hashSecret, randomCode } from "./security";

export type Member = typeof membersTable.$inferSelect;

const maskEmail = (e: string) => {
  const [user = "", domain = ""] = e.split("@");
  return `${user.slice(0, 2)}***@${domain}`;
};
const maskTail = (v: string) => `•••• ${v.slice(-3)}`;

export const maskMember = (m: Member): Member => ({
  ...m,
  email: maskEmail(m.email),
  phone: maskTail(m.phone),
  documentId: m.documentId ? maskTail(m.documentId) : null,
});

export async function toAccount(m: Member) {
  const [plan] = await db.select().from(plansTable).where(eq(plansTable.id, m.planId));
  const masked = maskMember(m);
  return {
    memberCode: m.memberCode, fullName: m.fullName, emailMasked: masked.email, phoneMasked: masked.phone, documentMasked: masked.documentId,
    planId: m.planId, planName: plan?.name ?? m.planId, branchId: m.branchId,
    branchName: siteConfig.branches.find((b) => b.id === m.branchId)?.name ?? m.branchId,
    goal: m.goal, status: m.status, createdAt: m.createdAt,
  };
}

export async function assertCatalog(planId?: string, branchId?: string): Promise<void> {
  if (planId !== undefined) {
    const [plan] = await db.select({ id: plansTable.id }).from(plansTable).where(eq(plansTable.id, planId));
    if (!plan) throw new HttpError(400, "El plan seleccionado no existe.");
  }
  if (branchId !== undefined && !siteConfig.branches.some((b) => b.id === branchId)) throw new HttpError(400, "La sede seleccionada no existe.");
}

/** Normaliza y valida los datos personales de un socio. */
export function normalize<T extends { fullName?: string; email?: string; phone?: string; documentId?: string; goal?: string }>(input: T): T {
  const out = { ...input };
  for (const key of ["fullName", "phone", "documentId", "goal"] as const) {
    if (out[key] !== undefined) (out as Record<string, unknown>)[key] = clean(out[key]!);
  }
  if (out.email !== undefined) out.email = out.email.trim().toLowerCase();
  if (out.fullName !== undefined && out.fullName.length < 3) throw new HttpError(400, "Escribe tu nombre completo.");
  if (out.phone !== undefined && !/^\+?[0-9 ()-]{7,20}$/.test(out.phone)) throw new HttpError(400, "El teléfono no es válido.");
  if (out.goal !== undefined && !siteConfig.goals.includes(out.goal)) throw new HttpError(400, "Selecciona un objetivo de la lista.");
  return out;
}

export async function newCredentials() {
  const accessCode = randomCode(10);
  return { memberCode: `GYM-${randomCode(8)}`, accessCode, accessCodeHash: await hashSecret(accessCode) };
}

export const isDuplicate = (err: unknown) => {
  const e = err as { code?: string; cause?: { code?: string } };
  return e?.code === "23505" || e?.cause?.code === "23505";
};

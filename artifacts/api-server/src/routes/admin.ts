import { Router, type IRouter } from "express";
import { and, asc, count, desc, eq, gte, ilike, ne, or, type SQL } from "drizzle-orm";
import { db, membersTable, plansTable, adminUsersTable, auditLogTable } from "@workspace/db";
import {
  GetDashboardResponse, ListMembersQueryParams, ListMembersResponse, CreateMemberBody, CreateMemberResponse, ExportMembersBody, ExportMembersResponse,
  GetMemberParams, GetMemberResponse, UpdateMemberParams, UpdateMemberBody, UpdateMemberResponse, RegenerateAccessCodeParams, RegenerateAccessCodeResponse,
  UpdatePlanParams, UpdatePlanBody, UpdatePlanResponse, ListAuditLogQueryParams, ListAuditLogResponse, ListAdminUsersResponse,
  CreateAdminUserBody, CreateAdminUserResponse, UpdateAdminUserParams, UpdateAdminUserBody, UpdateAdminUserResponse,
  RevokeAdminSessionsParams, RevokeAdminSessionsResponse, ListIntegrationsResponse,
} from "@workspace/api-zod";
import { siteConfig } from "../config/site";
import { clean, HttpError, validate } from "../lib/http";
import { hashSecret } from "../lib/security";
import { audit, verifyAuditChain } from "../lib/audit";
import { revokeAll } from "../lib/sessions";
import { assertCatalog, isDuplicate, maskMember, newCredentials, normalize, type Member } from "../lib/members";
import { requireAdmin, type Role } from "../middlewares/adminAuth";
import { integrationStatus } from "../integrations";

const router: IRouter = Router();
const SUPER: Role[] = ["super_admin"];
const EDITORS: Role[] = ["super_admin", "reception_admin"];
const AUDITORS: Role[] = ["super_admin", "readonly_analyst"];

type Filter = { q?: string; planId?: string; branchId?: string; status?: Member["status"]; source?: Member["source"] };

function where(f: Filter, searchPii: boolean): SQL | undefined {
  const q = f.q?.trim();
  const like = q ? `%${q.replace(/[\\%_]/g, "\\$&")}%` : null;
  return and(
    like ? or(ilike(membersTable.fullName, like), ilike(membersTable.memberCode, like), ...(searchPii ? [ilike(membersTable.email, like), ilike(membersTable.phone, like), ilike(membersTable.documentId, like)] : [])) : undefined,
    f.planId ? eq(membersTable.planId, f.planId) : undefined,
    f.branchId ? eq(membersTable.branchId, f.branchId) : undefined,
    f.status ? eq(membersTable.status, f.status) : undefined,
    f.source ? eq(membersTable.source, f.source) : undefined,
  );
}
const view = (role: Role) => (m: Member) => (role === "readonly_analyst" ? maskMember(m) : m);

async function findMember(id: number): Promise<Member> {
  const [member] = await db.select().from(membersTable).where(eq(membersTable.id, id));
  if (!member) throw new HttpError(404, "Socio no encontrado.");
  return member;
}

router.get("/admin/dashboard", async (req, res): Promise<void> => {
  const admin = await requireAdmin(req);
  const [members, plans] = await Promise.all([
    db.select().from(membersTable).orderBy(desc(membersTable.createdAt)),
    db.select().from(plansTable).orderBy(asc(plansTable.sortOrder)),
  ]);
  // Colombia: UTC-5 sin horario de verano. La semana inicia el lunes.
  const local = new Date(Date.now() - 5 * 3600_000);
  const today = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) + 5 * 3600_000;
  const week = today - ((local.getUTCDay() + 6) % 7) * 86400_000;
  const group = (field: "status" | "planId" | "branchId" | "source", labels: [string, string][]) =>
    labels.map(([key, label]) => ({ key, label, count: members.filter((m) => m[field] === key).length }));
  const alerts = AUDITORS.includes(admin.role)
    ? await db.select().from(auditLogTable).where(ne(auditLogTable.severity, "info")).orderBy(desc(auditLogTable.id)).limit(8)
    : [];
  res.json(GetDashboardResponse.parse({
    totalMembers: members.length,
    newToday: members.filter((m) => m.createdAt.getTime() >= today).length,
    newThisWeek: members.filter((m) => m.createdAt.getTime() >= week).length,
    byStatus: group("status", [["activo", "Activo"], ["pendiente_pago", "Pendiente de pago"], ["suspendido", "Suspendido"]]),
    byPlan: group("planId", plans.map((p) => [p.id, p.name])),
    byBranch: group("branchId", siteConfig.branches.map((b) => [b.id, b.name])),
    bySource: group("source", [["qr_scan", "Escaneo QR"], ["direct_web", "Web directa"], ["admin_manual", "Recepción"]]),
    securityAlerts: alerts,
    recentMembers: members.slice(0, 6).map(view(admin.role)),
  }));
});

router.get("/admin/members", async (req, res): Promise<void> => {
  const admin = await requireAdmin(req);
  const query = validate(ListMembersQueryParams, req.query);
  const condition = where(query, admin.role !== "readonly_analyst");
  const [total] = await db.select({ n: count() }).from(membersTable).where(condition);
  const items = await db.select().from(membersTable).where(condition).orderBy(desc(membersTable.createdAt)).limit(query.pageSize).offset((query.page - 1) * query.pageSize);
  res.json(ListMembersResponse.parse({ items: items.map(view(admin.role)), total: total!.n, page: query.page, pageSize: query.pageSize, piiMasked: admin.role === "readonly_analyst" }));
});

router.post("/admin/members", async (req, res): Promise<void> => {
  const admin = await requireAdmin(req, EDITORS);
  const input = normalize(validate(CreateMemberBody, req.body));
  await assertCatalog(input.planId, input.branchId);
  const { accessCode, memberCode, accessCodeHash } = await newCredentials();
  try {
    await db.insert(membersTable).values({ ...input, documentId: input.documentId || null, memberCode, accessCodeHash, source: "admin_manual" });
  } catch (err) {
    if (isDuplicate(err)) throw new HttpError(409, "Ya existe un socio con ese correo.");
    throw err;
  }
  await audit(req, "socio.alta", admin.email, `${memberCode} origen=admin_manual sede=${input.branchId}`);
  res.status(201).json(CreateMemberResponse.parse({ memberCode, accessCode }));
});

router.post("/admin/members/export", async (req, res): Promise<void> => {
  const admin = await requireAdmin(req, SUPER);
  const filter = validate(ExportMembersBody, req.body);
  const rows = await db.select().from(membersTable).where(where(filter, true)).orderBy(desc(membersTable.createdAt));
  // Las celdas que empiezan como fórmula se neutralizan (inyección CSV).
  const cell = (v: string) => `"${(/^[=+\-@\t\r]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`;
  const header = ["id_socio", "nombre", "correo", "telefono", "documento", "plan", "sede", "objetivo", "estado", "origen", "fecha_alta"];
  const csv = "\uFEFF" + [header, ...rows.map((m) => [m.memberCode, m.fullName, m.email, m.phone, m.documentId ?? "", m.planId, m.branchId, m.goal, m.status, m.source, m.createdAt.toISOString()])]
    .map((r) => r.map(cell).join(",")).join("\r\n");
  await audit(req, "datos.exportacion_csv", admin.email, `${rows.length} registros`, "warning");
  res.json(ExportMembersResponse.parse({ filename: `socios-${new Date().toISOString().slice(0, 10)}.csv`, csv, rows: rows.length }));
});

router.get("/admin/members/:id", async (req, res): Promise<void> => {
  const admin = await requireAdmin(req);
  const { id } = validate(GetMemberParams, req.params);
  res.json(GetMemberResponse.parse(view(admin.role)(await findMember(id))));
});

router.patch("/admin/members/:id", async (req, res): Promise<void> => {
  const admin = await requireAdmin(req, EDITORS);
  const { id } = validate(UpdateMemberParams, req.params);
  const input = normalize(validate(UpdateMemberBody, req.body));
  const before = await findMember(id);
  await assertCatalog(input.planId, input.branchId);
  const changes = { ...input, ...(input.documentId !== undefined ? { documentId: input.documentId || null } : {}) };
  const changed = Object.entries(changes).filter(([k, v]) => v !== undefined && before[k as keyof Member] !== v).map(([k]) => k);
  if (!changed.length) {
    res.json(UpdateMemberResponse.parse(before));
    return;
  }
  let updated;
  try {
    [updated] = await db.update(membersTable).set(changes).where(eq(membersTable.id, id)).returning();
  } catch (err) {
    if (isDuplicate(err)) throw new HttpError(409, "Ya existe un socio con ese correo.");
    throw err;
  }
  const status = changed.includes("status") ? ` estado ${before.status} -> ${input.status}` : "";
  await audit(req, status ? "socio.cambio_estado" : "socio.edicion", admin.email, `${before.memberCode} campos: ${changed.join(", ")}${status}`);
  res.json(UpdateMemberResponse.parse(updated));
});

router.post("/admin/members/:id/access-code", async (req, res): Promise<void> => {
  const admin = await requireAdmin(req, EDITORS);
  const { id } = validate(RegenerateAccessCodeParams, req.params);
  const member = await findMember(id);
  const { accessCode, accessCodeHash } = await newCredentials();
  await db.update(membersTable).set({ accessCodeHash }).where(eq(membersTable.id, id));
  await revokeAll("member", id);
  await audit(req, "socio.regenera_codigo", admin.email, member.memberCode, "warning");
  res.json(RegenerateAccessCodeResponse.parse({ memberCode: member.memberCode, accessCode }));
});

router.patch("/admin/plans/:planId", async (req, res): Promise<void> => {
  const admin = await requireAdmin(req, SUPER);
  const { planId } = validate(UpdatePlanParams, req.params);
  const input = validate(UpdatePlanBody, req.body);
  const [before] = await db.select().from(plansTable).where(eq(plansTable.id, planId));
  if (!before) throw new HttpError(404, "Plan no encontrado.");
  const [updated] = await db.update(plansTable).set({
    name: clean(input.name), description: clean(input.description), priceCop: input.priceCop, billingPeriod: clean(input.billingPeriod),
    badge: input.badge ? clean(input.badge) : null, benefits: input.benefits.map(clean).filter(Boolean), highlighted: input.highlighted,
  }).where(eq(plansTable.id, planId)).returning();
  await audit(req, "plan.edicion", admin.email, `${planId}: precio ${before.priceCop} -> ${input.priceCop}`);
  res.json(UpdatePlanResponse.parse(updated));
});

router.get("/admin/audit", async (req, res): Promise<void> => {
  await requireAdmin(req, AUDITORS);
  const query = validate(ListAuditLogQueryParams, req.query);
  const condition = query.severity ? eq(auditLogTable.severity, query.severity) : undefined;
  const pageSize = 25;
  const [total] = await db.select({ n: count() }).from(auditLogTable).where(condition);
  const items = await db.select().from(auditLogTable).where(condition).orderBy(desc(auditLogTable.id)).limit(pageSize).offset((query.page - 1) * pageSize);
  res.json(ListAuditLogResponse.parse({ items, total: total!.n, page: query.page, pageSize, chainValid: await verifyAuditChain() }));
});

router.get("/admin/users", async (req, res): Promise<void> => {
  await requireAdmin(req, SUPER);
  res.json(ListAdminUsersResponse.parse(await db.select().from(adminUsersTable).orderBy(asc(adminUsersTable.id))));
});

router.post("/admin/users", async (req, res): Promise<void> => {
  const admin = await requireAdmin(req, SUPER);
  const input = validate(CreateAdminUserBody, req.body);
  let created;
  try {
    [created] = await db.insert(adminUsersTable).values({ email: input.email.trim().toLowerCase(), name: clean(input.name), role: input.role, passwordHash: await hashSecret(input.password) }).returning();
  } catch (err) {
    if (isDuplicate(err)) throw new HttpError(409, "Ya existe un usuario con ese correo.");
    throw err;
  }
  await audit(req, "admin.usuario_creado", admin.email, `${created!.email} rol=${created!.role}`, "warning");
  res.status(201).json(CreateAdminUserResponse.parse(created));
});

router.patch("/admin/users/:id", async (req, res): Promise<void> => {
  const admin = await requireAdmin(req, SUPER);
  const { id } = validate(UpdateAdminUserParams, req.params);
  const input = validate(UpdateAdminUserBody, req.body);
  if (id === admin.id) throw new HttpError(400, "No puedes cambiar tu propio rol ni desactivarte.");
  const [updated] = await db.update(adminUsersTable).set(input).where(eq(adminUsersTable.id, id)).returning();
  if (!updated) throw new HttpError(404, "Usuario no encontrado.");
  await revokeAll("admin", id);
  await audit(req, "admin.usuario_actualizado", admin.email, `${updated.email} ${JSON.stringify(input)}`, "warning");
  res.json(UpdateAdminUserResponse.parse(updated));
});

router.post("/admin/users/:id/revoke-sessions", async (req, res): Promise<void> => {
  const admin = await requireAdmin(req, SUPER);
  const { id } = validate(RevokeAdminSessionsParams, req.params);
  await revokeAll("admin", id);
  await audit(req, "admin.sesiones_revocadas", admin.email, `Usuario #${id}`, "warning");
  res.json(RevokeAdminSessionsResponse.parse({ ok: true }));
});

router.get("/admin/integrations", async (req, res): Promise<void> => {
  await requireAdmin(req, SUPER);
  res.json(ListIntegrationsResponse.parse(integrationStatus()));
});

export default router;

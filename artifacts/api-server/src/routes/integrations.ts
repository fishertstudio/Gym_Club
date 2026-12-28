import { Router, raw, type IRouter } from "express";
import { createHmac } from "node:crypto";
import { eq } from "drizzle-orm";
import { db, membersTable, webhookEventsTable, attendanceTable } from "@workspace/db";
import { modeOf } from "../integrations";
import { HttpError } from "../lib/http";
import { safeEqual, verifySecret, dummyHash } from "../lib/security";
import { rateLimit } from "../lib/rateLimit";
import { audit } from "../lib/audit";
import { siteConfig } from "../config/site";

/** Cuerpo sin procesar: la firma se verifica sobre los bytes exactos. */
export const webhookBody = raw({ type: "*/*", limit: "32kb" });

const router: IRouter = Router();

// Firma: x-signature = hex(HMAC_SHA256(secret, `${x-timestamp}.${cuerpo}`))
router.post("/integrations/payments/webhook", async (req, res): Promise<void> => {
  const secret = process.env.PAYMENTS_WEBHOOK_SECRET;
  if (modeOf("PAYMENTS_MODE") === "disabled" || !secret) throw new HttpError(503, "Integración de pagos deshabilitada.");
  const body = Buffer.isBuffer(req.body) ? req.body.toString("utf8") : "";
  const timestamp = Number(req.get("x-timestamp"));
  const expected = createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex");
  if (!Number.isFinite(timestamp) || Math.abs(Date.now() / 1000 - timestamp) > 300 || !safeEqual(expected, req.get("x-signature") ?? "")) {
    await audit(req, "webhook.firma_invalida", "pagos", "Firma o marca de tiempo inválida", "critical");
    throw new HttpError(401, "Firma inválida.");
  }
  let event: { id?: unknown; type?: unknown; memberCode?: unknown };
  try {
    event = JSON.parse(body);
  } catch {
    throw new HttpError(400, "JSON inválido.");
  }
  const status = event.type === "payment.approved" ? "activo" : event.type === "payment.overdue" ? "suspendido" : null;
  if (typeof event.id !== "string" || typeof event.memberCode !== "string" || !status) throw new HttpError(400, "Evento no soportado.");
  const { id, memberCode } = event as { id: string; memberCode: string };
  const applied = await db.transaction(async (tx) => {
    const [fresh] = await tx.insert(webhookEventsTable).values({ id: `payments:${id}`, provider: "payments" }).onConflictDoNothing().returning();
    if (!fresh) return false;
    const [member] = await tx.update(membersTable).set({ status }).where(eq(membersTable.memberCode, memberCode)).returning({ id: membersTable.id });
    if (!member) throw new HttpError(404, "Socio no encontrado.");
    return true;
  });
  if (applied) await audit(req, "socio.estado_por_pago", "pagos", `${memberCode} -> ${status}`);
  res.json({ ok: true, duplicate: !applied });
});

router.post("/integrations/access/validate", async (req, res): Promise<void> => {
  const key = process.env.ACCESS_CONTROL_API_KEY;
  if (modeOf("ACCESS_CONTROL_MODE") === "disabled" || !key) throw new HttpError(503, "Control de acceso deshabilitado.");
  await rateLimit(req, "torniquete", 120, 60, 300);
  if (!safeEqual(req.get("x-api-key") ?? "", key)) throw new HttpError(401, "Llave inválida.");
  const { memberCode, accessCode, branchId } = (req.body ?? {}) as Record<string, unknown>;
  if (typeof memberCode !== "string" || typeof accessCode !== "string" || typeof branchId !== "string" || !siteConfig.branches.some((b) => b.id === branchId)) {
    throw new HttpError(400, "Datos inválidos.");
  }
  await rateLimit(req, "torniquete-socio", 10, 60, 300, memberCode);
  const [member] = await db.select().from(membersTable).where(eq(membersTable.memberCode, memberCode));
  const valid = await verifySecret(accessCode, member?.accessCodeHash ?? (await dummyHash));
  const reason = !member || !valid ? "credencial_invalida" : member.status !== "activo" ? member.status : member.planId === "base" && member.branchId !== branchId ? "sede_no_incluida" : null;
  if (!reason && member) await db.insert(attendanceTable).values({ memberId: member.id, branchId });
  res.json({ granted: !reason, reason });
});

export default router;

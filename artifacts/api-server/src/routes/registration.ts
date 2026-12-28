import { Router, type IRouter } from "express";
import { eq, lt } from "drizzle-orm";
import { db, membersTable, usedQrNoncesTable } from "@workspace/db";
import {
  CreateRegistrationQrBody, CreateRegistrationQrResponse, VerifyRegistrationQrBody, VerifyRegistrationQrResponse,
  RegisterMemberBody, RegisterMemberResponse, LoginMemberBody, LoginMemberResponse, LogoutMemberResponse, GetMemberAccountResponse,
} from "@workspace/api-zod";
import { siteConfig } from "../config/site";
import { HttpError, validate } from "../lib/http";
import { dummyHash, randomToken, safeEqual, signQr, verifySecret } from "../lib/security";
import { rateLimit } from "../lib/rateLimit";
import { audit } from "../lib/audit";
import { startSession, endSession, readSession } from "../lib/sessions";
import { assertCatalog, isDuplicate, newCredentials, normalize, toAccount } from "../lib/members";
import { crm, notifications } from "../integrations";

const router: IRouter = Router();
const ttlSeconds = () => Math.min(3600, Math.max(60, Number(process.env.QR_TTL_SECONDS) || 600));

type Qr = { planId: string; branchId: string; nonce: string; exp: number; sig: string };

async function qrProblem(qr: Qr): Promise<string | null> {
  if (!safeEqual(signQr(qr), qr.sig)) return "firma_invalida";
  if (qr.exp * 1000 < Date.now()) return "vencido";
  if (siteConfig.registration.qrSingleUse) {
    const [used] = await db.select().from(usedQrNoncesTable).where(eq(usedQrNoncesTable.nonce, qr.nonce));
    if (used) return "ya_usado";
  }
  return null;
}

router.post("/registration/qr", async (req, res): Promise<void> => {
  await rateLimit(req, "qr", 30, 600, 600);
  const body = validate(CreateRegistrationQrBody, req.body);
  const branchId = body.branchId || siteConfig.brand.defaultBranchId;
  await assertCatalog(body.planId, branchId);
  const ttl = ttlSeconds();
  const payload = { planId: body.planId, branchId, nonce: randomToken(16), exp: Math.floor(Date.now() / 1000) + ttl };
  res.json(CreateRegistrationQrResponse.parse({ ...payload, sig: signQr(payload), ttlSeconds: ttl }));
});

router.post("/registration/qr/verify", async (req, res): Promise<void> => {
  await rateLimit(req, "qr-verificar", 60, 600, 600);
  const qr = validate(VerifyRegistrationQrBody, req.body);
  const reason = await qrProblem(qr);
  if (reason === "firma_invalida") await audit(req, "seguridad.qr_manipulado", "anónimo", "Firma de QR inválida", "warning");
  res.json(VerifyRegistrationQrResponse.parse({ valid: !reason, reason, planId: qr.planId, branchId: qr.branchId, expiresAt: new Date(Math.min(qr.exp, 4_000_000_000) * 1000) }));
});

router.post("/registration", async (req, res): Promise<void> => {
  await rateLimit(req, "registro", 8, 600, 900);
  const input = normalize(validate(RegisterMemberBody, req.body));
  if (!input.acceptTerms) throw new HttpError(400, "Debes aceptar los términos y la política de datos.");
  await assertCatalog(input.planId, input.branchId);
  const { qr } = input;
  if (qr && (await qrProblem(qr))) throw new HttpError(400, "El código QR no es válido, expiró o ya fue usado. Genera uno nuevo.", "qr_invalid");

  const { accessCode, memberCode, accessCodeHash } = await newCredentials();
  const source = qr ? ("qr_scan" as const) : ("direct_web" as const);
  let member;
  try {
    member = await db.transaction(async (tx) => {
      if (qr && siteConfig.registration.qrSingleUse) {
        await tx.delete(usedQrNoncesTable).where(lt(usedQrNoncesTable.expiresAt, new Date()));
        const [claimed] = await tx.insert(usedQrNoncesTable).values({ nonce: qr.nonce, expiresAt: new Date(qr.exp * 1000) }).onConflictDoNothing().returning();
        if (!claimed) throw new HttpError(409, "Este código QR ya fue utilizado.", "qr_invalid");
      }
      const [created] = await tx.insert(membersTable).values({
        memberCode, accessCodeHash, source, fullName: input.fullName, email: input.email, phone: input.phone,
        documentId: input.documentId || null, planId: input.planId, branchId: input.branchId, goal: input.goal,
        status: siteConfig.registration.initialStatus, termsAcceptedAt: new Date(),
      }).returning();
      return created!;
    });
  } catch (err) {
    if (isDuplicate(err)) throw new HttpError(409, "No fue posible crear la cuenta con estos datos. Si ya eres socio, ingresa con tu ID y código de acceso.");
    throw err;
  }
  await audit(req, "socio.alta", "público", `${member.memberCode} origen=${source} sede=${member.branchId}`);
  await startSession(req, res, "member", member.id);
  await notifications.send("email", "bienvenida", member.memberCode);
  await crm.syncLead({ memberCode: member.memberCode, planId: member.planId, branchId: member.branchId });
  res.status(201).json(RegisterMemberResponse.parse({ member: await toAccount(member), accessCode }));
});

router.post("/member/login", async (req, res): Promise<void> => {
  await rateLimit(req, "socio-login-ip", 20, 900, 900);
  const body = validate(LoginMemberBody, req.body);
  const code = body.memberCode.trim().toUpperCase();
  await rateLimit(req, "socio-login", 6, 900, 900, `${code}|${req.ip}`);
  const [member] = await db.select().from(membersTable).where(eq(membersTable.memberCode, code));
  const ok = await verifySecret(body.accessCode.trim().toUpperCase(), member?.accessCodeHash ?? (await dummyHash));
  if (!member || !ok) {
    await audit(req, "socio.login_fallido", "público", "Credenciales de socio inválidas", "warning");
    throw new HttpError(401, "ID de socio o código de acceso incorrectos.");
  }
  await startSession(req, res, "member", member.id);
  res.json(LoginMemberResponse.parse(await toAccount(member)));
});

router.post("/member/logout", async (req, res): Promise<void> => {
  await endSession(req, res, "member");
  res.json(LogoutMemberResponse.parse({ ok: true }));
});

router.get("/member/me", async (req, res): Promise<void> => {
  const session = await readSession(req, "member");
  const [member] = session ? await db.select().from(membersTable).where(eq(membersTable.id, session.subjectId)) : [];
  if (!member) throw new HttpError(401, "Inicia sesión para ver tu cuenta.");
  res.json(GetMemberAccountResponse.parse(await toAccount(member)));
});

export default router;

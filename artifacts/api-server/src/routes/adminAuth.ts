import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, adminUsersTable } from "@workspace/db";
import {
  LoginAdminBody, LoginAdminResponse, LogoutAdminResponse, GetAdminMeResponse, ChangeAdminPasswordBody, ChangeAdminPasswordResponse,
  SetupAdminMfaResponse, EnableAdminMfaBody, EnableAdminMfaResponse, DisableAdminMfaBody, DisableAdminMfaResponse,
} from "@workspace/api-zod";
import { siteConfig } from "../config/site";
import { HttpError, validate } from "../lib/http";
import { decrypt, dummyHash, encrypt, hashSecret, matchTotp, newTotpSecret, verifySecret } from "../lib/security";
import { rateLimit } from "../lib/rateLimit";
import { audit } from "../lib/audit";
import { endSession, revokeAll, startSession } from "../lib/sessions";
import { requireAdmin } from "../middlewares/adminAuth";

const router: IRouter = Router();
const pending = { allowPasswordPending: true };

router.post("/admin/auth/login", async (req, res): Promise<void> => {
  await rateLimit(req, "admin-login-ip", 20, 900, 900);
  const body = validate(LoginAdminBody, req.body);
  const email = body.email.trim().toLowerCase();
  await rateLimit(req, "admin-login", 6, 900, 900, `${email}|${req.ip}`);
  const [admin] = await db.select().from(adminUsersTable).where(eq(adminUsersTable.email, email));
  const ok = await verifySecret(body.password, admin?.passwordHash ?? (await dummyHash));
  const fail = async (why: string): Promise<never> => {
    await audit(req, "admin.login_fallido", admin?.email ?? "desconocido", why, "warning");
    throw new HttpError(401, "Credenciales incorrectas.");
  };
  if (!admin || !ok) return fail("Contraseña o usuario inválido");
  if (!admin.active) return fail("Cuenta desactivada");
  let step: number | null = admin.mfaLastStep;
  if (admin.mfaEnabled) {
    if (!body.totp) throw new HttpError(401, "Ingresa el código de verificación.", "mfa_required");
    step = matchTotp(decrypt(admin.mfaSecretEncrypted!), body.totp, admin.mfaLastStep);
    if (step === null) return fail("Código MFA inválido");
  }
  const [updated] = await db.update(adminUsersTable).set({ lastLoginAt: new Date(), mfaLastStep: step }).where(eq(adminUsersTable.id, admin.id)).returning();
  await startSession(req, res, "admin", admin.id);
  await audit(req, "admin.login", admin.email, "Inicio de sesión");
  res.json(LoginAdminResponse.parse(updated));
});

router.post("/admin/auth/logout", async (req, res): Promise<void> => {
  await endSession(req, res, "admin");
  res.json(LogoutAdminResponse.parse({ ok: true }));
});

router.get("/admin/auth/me", async (req, res): Promise<void> => {
  res.json(GetAdminMeResponse.parse(await requireAdmin(req, undefined, pending)));
});

router.post("/admin/auth/password", async (req, res): Promise<void> => {
  const admin = await requireAdmin(req, undefined, pending);
  await rateLimit(req, "admin-password", 6, 900, 900, String(admin.id));
  const body = validate(ChangeAdminPasswordBody, req.body);
  if (!(await verifySecret(body.currentPassword, admin.passwordHash))) throw new HttpError(400, "La contraseña actual no es correcta.");
  if (body.newPassword === body.currentPassword) throw new HttpError(400, "La nueva contraseña debe ser diferente.");
  const [updated] = await db.update(adminUsersTable).set({ passwordHash: await hashSecret(body.newPassword), mustChangePassword: false }).where(eq(adminUsersTable.id, admin.id)).returning();
  await revokeAll("admin", admin.id);
  await startSession(req, res, "admin", admin.id);
  await audit(req, "admin.cambio_contrasena", admin.email, "Contraseña actualizada y sesiones anteriores revocadas");
  res.json(ChangeAdminPasswordResponse.parse(updated));
});

router.post("/admin/auth/mfa/setup", async (req, res): Promise<void> => {
  const admin = await requireAdmin(req);
  if (admin.mfaEnabled) throw new HttpError(409, "La verificación en dos pasos ya está activa.");
  const secret = newTotpSecret();
  await db.update(adminUsersTable).set({ mfaSecretEncrypted: encrypt(secret) }).where(eq(adminUsersTable.id, admin.id));
  const issuer = encodeURIComponent(siteConfig.brand.name);
  res.json(SetupAdminMfaResponse.parse({ secret, otpauthUrl: `otpauth://totp/${issuer}:${encodeURIComponent(admin.email)}?secret=${secret}&issuer=${issuer}` }));
});

async function toggleMfa(req: Parameters<typeof requireAdmin>[0], code: string, enable: boolean) {
  const admin = await requireAdmin(req);
  await rateLimit(req, "admin-mfa", 6, 900, 900, String(admin.id));
  if (!admin.mfaSecretEncrypted || admin.mfaEnabled === enable) throw new HttpError(409, "Operación no disponible.");
  const step = matchTotp(decrypt(admin.mfaSecretEncrypted), code, admin.mfaLastStep);
  if (step === null) throw new HttpError(400, "Código incorrecto. Espera el siguiente e inténtalo de nuevo.");
  const [updated] = await db.update(adminUsersTable)
    .set({ mfaEnabled: enable, mfaLastStep: step, ...(enable ? {} : { mfaSecretEncrypted: null }) })
    .where(eq(adminUsersTable.id, admin.id)).returning();
  await audit(req, enable ? "admin.mfa_activado" : "admin.mfa_desactivado", admin.email, "Verificación en dos pasos", enable ? "info" : "warning");
  return updated;
}

router.post("/admin/auth/mfa/enable", async (req, res): Promise<void> => {
  const { code } = validate(EnableAdminMfaBody, req.body);
  res.json(EnableAdminMfaResponse.parse(await toggleMfa(req, code, true)));
});

router.post("/admin/auth/mfa/disable", async (req, res): Promise<void> => {
  const { code } = validate(DisableAdminMfaBody, req.body);
  res.json(DisableAdminMfaResponse.parse(await toggleMfa(req, code, false)));
});

export default router;

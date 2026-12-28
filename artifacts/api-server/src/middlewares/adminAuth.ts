import type { Request } from "express";
import { eq } from "drizzle-orm";
import { db, adminUsersTable } from "@workspace/db";
import { HttpError } from "../lib/http";
import { readSession } from "../lib/sessions";
import { audit } from "../lib/audit";

export type Admin = typeof adminUsersTable.$inferSelect;
export type Role = Admin["role"];

export async function requireAdmin(req: Request, roles?: Role[], opts: { allowPasswordPending?: boolean } = {}): Promise<Admin> {
  const session = await readSession(req, "admin");
  const [admin] = session ? await db.select().from(adminUsersTable).where(eq(adminUsersTable.id, session.subjectId)) : [];
  if (!admin || !admin.active) throw new HttpError(401, "Inicia sesión para continuar.");
  if (admin.mustChangePassword && !opts.allowPasswordPending) throw new HttpError(403, "Debes cambiar tu contraseña antes de continuar.", "password_change_required");
  if (roles && !roles.includes(admin.role)) {
    await audit(req, "seguridad.acceso_denegado", admin.email, `${req.method} ${req.path}`, "warning");
    throw new HttpError(403, "Tu perfil no tiene permiso para esta acción.");
  }
  return admin;
}

import { count } from "drizzle-orm";
import { db, plansTable, adminUsersTable, membersTable } from "@workspace/db";
import { defaultPlans, siteConfig } from "../config/site";
import { hashSecret } from "./security";
import { newCredentials } from "./members";
import { logger } from "./logger";

/** Solo para desarrollo local. Obliga a cambiar la contraseña en el primer ingreso. */
const DEMO_PASSWORD = "CambiaEsto!2026";

export async function seed(): Promise<void> {
  await db.insert(plansTable).values(defaultPlans).onConflictDoNothing();
  const [admins] = await db.select({ n: count() }).from(adminUsersTable);
  const dev = process.env.NODE_ENV === "development";

  if (admins!.n === 0) {
    if (dev) {
      const users = [
        { email: "admin@demo.local", name: "Administración demo", role: "super_admin" as const },
        { email: "recepcion@demo.local", name: "Recepción demo", role: "reception_admin" as const },
        { email: "analista@demo.local", name: "Análisis demo", role: "readonly_analyst" as const },
      ];
      for (const user of users) {
        await db.insert(adminUsersTable).values({ ...user, passwordHash: await hashSecret(DEMO_PASSWORD) }).onConflictDoNothing();
      }
      logger.warn("Cuentas administrativas DEMO creadas: cambia las contraseñas en el primer ingreso");
    } else {
      const email = process.env.ADMIN_BOOTSTRAP_EMAIL?.trim().toLowerCase();
      const password = process.env.ADMIN_BOOTSTRAP_PASSWORD;
      if (email && password && password.length >= 12) {
        await db.insert(adminUsersTable).values({ email, name: "Administración", role: "super_admin", passwordHash: await hashSecret(password) }).onConflictDoNothing();
      } else {
        logger.warn("Sin administradores: define ADMIN_BOOTSTRAP_EMAIL y ADMIN_BOOTSTRAP_PASSWORD (12+ caracteres)");
      }
    }
  }

  const [members] = await db.select({ n: count() }).from(membersTable);
  if (dev && members!.n === 0) {
    const demo = [
      ["Socio Demo Uno", "base", "activo", "direct_web", 0],
      ["Socia Demo Dos", "multisede", "activo", "qr_scan", 0],
      ["Socio Demo Tres", "corporativo", "pendiente_pago", "qr_scan", 1],
      ["Socia Demo Cuatro", "multisede", "suspendido", "admin_manual", 2],
      ["Socio Demo Cinco", "multisede", "activo", "direct_web", 1],
    ] as const;
    for (const [i, [fullName, planId, status, source, branch]] of demo.entries()) {
      const { memberCode, accessCodeHash } = await newCredentials();
      await db.insert(membersTable).values({
        fullName, planId, status, source, memberCode, accessCodeHash, email: `socio${i + 1}@demo.local`, phone: `300000000${i + 1}`,
        branchId: siteConfig.branches[branch]!.id, goal: siteConfig.goals[i % siteConfig.goals.length]!,
        createdAt: new Date(Date.now() - i * 2 * 86400_000),
      }).onConflictDoNothing();
    }
  }
}

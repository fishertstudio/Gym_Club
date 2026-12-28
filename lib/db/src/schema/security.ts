import { pgTable, text, serial, integer, boolean, timestamp } from "drizzle-orm/pg-core";

const at = (name: string) => timestamp(name, { withTimezone: true });

export const adminUsersTable = pgTable("admin_users", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  role: text("role").$type<"super_admin" | "reception_admin" | "readonly_analyst">().notNull(),
  passwordHash: text("password_hash").notNull(),
  active: boolean("active").notNull().default(true),
  mustChangePassword: boolean("must_change_password").notNull().default(true),
  mfaEnabled: boolean("mfa_enabled").notNull().default(false),
  mfaSecretEncrypted: text("mfa_secret_encrypted"),
  mfaLastStep: integer("mfa_last_step"),
  lastLoginAt: at("last_login_at"),
  createdAt: at("created_at").notNull().defaultNow(),
});

export const sessionsTable = pgTable("sessions", {
  tokenHash: text("token_hash").primaryKey(),
  kind: text("kind").$type<"admin" | "member">().notNull(),
  subjectId: integer("subject_id").notNull(),
  expiresAt: at("expires_at").notNull(),
  lastSeenAt: at("last_seen_at").notNull().defaultNow(),
  revokedAt: at("revoked_at"),
});

export const usedQrNoncesTable = pgTable("used_qr_nonces", {
  nonce: text("nonce").primaryKey(),
  expiresAt: at("expires_at").notNull(),
});

export const rateLimitsTable = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull(),
  windowStart: at("window_start").notNull(),
  blockedUntil: at("blocked_until"),
});

export const auditLogTable = pgTable("audit_log", {
  id: serial("id").primaryKey(),
  action: text("action").notNull(),
  actor: text("actor").notNull(),
  severity: text("severity").$type<"info" | "warning" | "critical">().notNull(),
  detail: text("detail").notNull(),
  ip: text("ip").notNull(),
  prevHash: text("prev_hash").notNull(),
  hash: text("hash").notNull(),
  createdAt: at("created_at").notNull(),
});

export const webhookEventsTable = pgTable("webhook_events", {
  id: text("id").primaryKey(),
  provider: text("provider").notNull(),
  createdAt: at("created_at").notNull().defaultNow(),
});

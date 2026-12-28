import { pgTable, serial, integer, text, timestamp, index } from "drizzle-orm/pg-core";

export const membersTable = pgTable("members", {
  id: serial("id").primaryKey(),
  memberCode: text("member_code").notNull().unique(),
  fullName: text("full_name").notNull(),
  email: text("email").notNull().unique(),
  phone: text("phone").notNull(),
  documentId: text("document_id"),
  planId: text("plan_id").notNull(),
  branchId: text("branch_id").notNull(),
  goal: text("goal").notNull(),
  status: text("status").$type<"activo" | "pendiente_pago" | "suspendido">().notNull(),
  source: text("source").$type<"qr_scan" | "direct_web" | "admin_manual">().notNull(),
  accessCodeHash: text("access_code_hash").notNull(),
  termsAcceptedAt: timestamp("terms_accepted_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
}, (t) => [index("members_created_idx").on(t.createdAt)]);

export const attendanceTable = pgTable("attendance", {
  id: serial("id").primaryKey(),
  memberId: integer("member_id").notNull().references(() => membersTable.id),
  branchId: text("branch_id").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

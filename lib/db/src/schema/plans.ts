import { pgTable, text, integer, boolean, jsonb } from "drizzle-orm/pg-core";

export const plansTable = pgTable("plans", {
  id: text("id").primaryKey(),
  sortOrder: integer("sort_order").notNull().default(0),
  name: text("name").notNull(),
  description: text("description").notNull(),
  priceCop: integer("price_cop").notNull(),
  billingPeriod: text("billing_period").notNull(),
  badge: text("badge"),
  benefits: jsonb("benefits").$type<string[]>().notNull(),
  highlighted: boolean("highlighted").notNull().default(false),
});

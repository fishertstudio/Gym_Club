import type { Request } from "express";
import { sql } from "drizzle-orm";
import { db } from "@workspace/db";
import { HttpError } from "./http";
import { sha256 } from "./security";
import { audit } from "./audit";

/** Límite persistente (válido con varias instancias). Al excederlo bloquea temporalmente. */
export async function rateLimit(req: Request, scope: string, limit: number, windowSec: number, blockSec: number, subject = req.ip ?? "?"): Promise<void> {
  const key = `${scope}:${sha256(subject).slice(0, 32)}`;
  const result = await db.execute(sql`
    INSERT INTO rate_limits AS r (key, count, window_start) VALUES (${key}, 1, now())
    ON CONFLICT (key) DO UPDATE SET
      count = CASE WHEN r.window_start < now() - make_interval(secs => ${windowSec}) THEN 1 ELSE r.count + 1 END,
      window_start = CASE WHEN r.window_start < now() - make_interval(secs => ${windowSec}) THEN now() ELSE r.window_start END,
      blocked_until = CASE
        WHEN r.blocked_until > now() THEN r.blocked_until
        WHEN r.window_start >= now() - make_interval(secs => ${windowSec}) AND r.count + 1 > ${limit} THEN now() + make_interval(secs => ${blockSec})
        ELSE NULL END
    RETURNING count, (blocked_until > now()) AS blocked`);
  const row = result.rows[0] as { count: number; blocked: boolean | null };
  if (row.blocked) {
    if (Number(row.count) === limit + 1) await audit(req, "seguridad.bloqueo_temporal", "anónimo", `Demasiados intentos (${scope})`, "warning");
    throw new HttpError(429, "Demasiados intentos. Espera unos minutos e inténtalo de nuevo.");
  }
}

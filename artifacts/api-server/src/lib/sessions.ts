import type { CookieOptions, Request, Response } from "express";
import { and, eq, isNull } from "drizzle-orm";
import { db, sessionsTable } from "@workspace/db";
import { randomToken, sha256 } from "./security";

type Kind = "admin" | "member";
const COOKIE: Record<Kind, string> = { admin: "gym_admin", member: "gym_member" };
const TTL_MS: Record<Kind, number> = { admin: 8 * 3600_000, member: 7 * 86400_000 };
const IDLE_MS: Record<Kind, number> = { admin: 30 * 60_000, member: 7 * 86400_000 };

function cookieOptions(): CookieOptions {
  // La vista previa de desarrollo se muestra dentro de un iframe de otro sitio.
  const dev = process.env.NODE_ENV === "development";
  return { httpOnly: true, secure: true, sameSite: dev ? "none" : "strict", partitioned: dev, path: "/api" };
}

export async function startSession(req: Request, res: Response, kind: Kind, subjectId: number): Promise<void> {
  await endSession(req, res, kind);
  const token = randomToken();
  await db.insert(sessionsTable).values({ tokenHash: sha256(token), kind, subjectId, expiresAt: new Date(Date.now() + TTL_MS[kind]) });
  res.cookie(COOKIE[kind], token, { ...cookieOptions(), maxAge: TTL_MS[kind] });
}

export async function readSession(req: Request, kind: Kind) {
  const token = req.cookies?.[COOKIE[kind]] as string | undefined;
  if (!token) return null;
  const tokenHash = sha256(token);
  const [session] = await db.select().from(sessionsTable).where(and(eq(sessionsTable.tokenHash, tokenHash), eq(sessionsTable.kind, kind), isNull(sessionsTable.revokedAt)));
  const now = Date.now();
  if (!session || session.expiresAt.getTime() < now || session.lastSeenAt.getTime() < now - IDLE_MS[kind]) return null;
  await db.update(sessionsTable).set({ lastSeenAt: new Date() }).where(eq(sessionsTable.tokenHash, tokenHash));
  return session;
}

export async function endSession(req: Request, res: Response, kind: Kind): Promise<void> {
  const token = req.cookies?.[COOKIE[kind]] as string | undefined;
  if (token) await db.update(sessionsTable).set({ revokedAt: new Date() }).where(eq(sessionsTable.tokenHash, sha256(token)));
  res.clearCookie(COOKIE[kind], cookieOptions());
}

export async function revokeAll(kind: Kind, subjectId: number): Promise<void> {
  await db.update(sessionsTable).set({ revokedAt: new Date() }).where(and(eq(sessionsTable.kind, kind), eq(sessionsTable.subjectId, subjectId), isNull(sessionsTable.revokedAt)));
}

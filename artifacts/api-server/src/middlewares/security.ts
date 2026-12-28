import type { ErrorRequestHandler, RequestHandler } from "express";
import { HttpError } from "../lib/http";

/** CSRF: las operaciones que cambian estado solo se aceptan desde el mismo origen. */
export const sameOriginOnly: RequestHandler = (req, _res, next) => {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
  if (req.path.startsWith("/integrations/")) return next(); // servidor a servidor, con firma o llave propia
  const site = req.get("sec-fetch-site");
  if (site === "same-origin") return next();
  const origin = req.get("origin");
  let host = "";
  try {
    host = origin ? new URL(origin).host : "";
  } catch {
    host = "";
  }
  const allowed = [req.get("x-forwarded-host"), req.get("host")];
  if (!site && host && allowed.includes(host)) return next();
  next(new HttpError(403, "Solicitud rechazada por protección CSRF."));
};

export const noStore: RequestHandler = (_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  next();
};

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message, ...(err.code ? { code: err.code } : {}) });
    return;
  }
  const status = typeof err?.status === "number" && err.status < 500 ? err.status : 500;
  // Solo nombre y código: los mensajes de la base de datos pueden contener datos personales.
  if (status === 500) req.log.error({ name: err?.name, code: err?.code ?? err?.cause?.code }, "Error no controlado");
  res.status(status).json({ error: status === 500 ? "Ocurrió un error. Inténtalo de nuevo." : "Solicitud inválida." });
};

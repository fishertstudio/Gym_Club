import type { Request, Response } from "express";
import app from "./app.js";
import { logger } from "./lib/logger.js";
import { seed } from "./lib/seed.js";

let initialization: Promise<void> | undefined;

/**
 * Vercel's catch-all function for /api/*.
 * Seed only initial catalog/admin data; schema migrations run separately.
 */
export default function handler(req: Request, res: Response): void {
  const ready = (initialization ??= seed());

  void ready
    .then(() => app(req, res))
    .catch((err: unknown) => {
      const error = err as { name?: string; code?: string; cause?: { code?: string } };
      logger.error(
        { name: error?.name, code: error?.code ?? error?.cause?.code },
        "API initialization failed",
      );
      if (!res.headersSent) {
        res.status(503).json({ error: "Servicio temporalmente no disponible." });
      }
    });
}

import express, { type Express } from "express";
import cookieParser from "cookie-parser";
import pinoHttp from "pino-http";
import router from "./routes";
import { webhookBody } from "./routes/integrations";
import { errorHandler, noStore, sameOriginOnly } from "./middlewares/security";
import { logger } from "./lib/logger";

const app: Express = express();

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
// Solo se confía en saltos internos: la IP es la primera pública desde la derecha.
app.set("trust proxy", ["loopback", "uniquelocal"]);
app.disable("x-powered-by");
app.use("/api/integrations/payments/webhook", webhookBody);
app.use(express.json({ limit: "32kb" }));
app.use(cookieParser());
app.use("/api", noStore, sameOriginOnly, router);
app.use(errorHandler);

export default app;

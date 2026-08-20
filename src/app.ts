import { randomUUID } from "node:crypto";
import cors from "cors";
import express, { type NextFunction, type Request } from "express";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import { pinoHttp } from "pino-http";
import type { AppConfig } from "./config.js";
import type { Logger } from "./logger.js";
import { createEmailRouter } from "./services/email/router.js";
import { createSmsRouter } from "./services/sms/router.js";
import { sendValidationError } from "./shared/http.js";
import { requireApiKey } from "./shared/api-key-auth.js";
import { SlateUpstreamError, type SlateClient } from "./slate-client.js";

class CorsOriginError extends Error {
  constructor() {
    super("Origin is not allowed by CORS policy.");
    this.name = "CorsOriginError";
  }
}

export function createApp(config: AppConfig, slateClient: SlateClient, logger: Logger) {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", config.trustProxy);
  app.use(helmet());
  app.use(pinoHttp({
    logger,
    genReqId(req, res) {
      const incoming = req.headers["x-request-id"];
      const id = typeof incoming === "string" && incoming.length <= 128 ? incoming : randomUUID();
      res.setHeader("X-Request-ID", id);
      return id;
    }
  }));
  app.use((req, res, next) => {
    res.locals.requestId = req.id;
    next();
  });
  app.use(express.json({ limit: "64kb" }));

  if (config.allowedOrigins.length > 0) {
    app.use(cors((req: Request, callback) => {
      const origin = req.header("Origin");
      const requestOrigin = `${req.protocol}://${req.get("host")}`;
      const isAllowed = !origin || origin === requestOrigin || config.allowedOrigins.includes(origin);
      callback(isAllowed ? null : new CorsOriginError(), {
        origin: isAllowed,
        methods: ["GET", "POST"],
        allowedHeaders: ["Content-Type", "Idempotency-Key", "X-Request-ID", "X-API-Key"],
        exposedHeaders: ["X-Request-ID"]
      });
    }));
  }

  app.get("/health", (_req, res) => res.status(200).json({ status: "ok" }));
  app.use("/api", rateLimit({
    windowMs: config.rateLimit.windowMs,
    limit: config.rateLimit.max,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { success: false, error: { code: "RATE_LIMITED", message: "Too many requests. Try again later." } }
  }));
  app.use("/api", requireApiKey(config.apiKey));
  app.use("/api/undergrad", createEmailRouter(slateClient, config.slate.undergrad.emailImportUrl));
  app.use("/api/undergrad", createSmsRouter(slateClient, config.slate.undergrad.smsImportUrl));
  app.use("/api/grad", createEmailRouter(slateClient, config.slate.grad.emailImportUrl));
  app.use("/api/grad", createSmsRouter(slateClient, config.slate.grad.smsImportUrl));

  app.use((_req, res) => res.status(404).json({
    success: false,
    error: { code: "NOT_FOUND", message: "Route not found." },
    requestId: res.locals.requestId
  }));
  app.use((error: unknown, _req: Request, res: express.Response, _next: NextFunction) => {
    if (error instanceof CorsOriginError) return res.status(403).json({ success: false, error: { code: "ORIGIN_NOT_ALLOWED", message: error.message }, requestId: res.locals.requestId });
    if (error instanceof SlateUpstreamError) return res.status(502).json({ success: false, error: { code: "SLATE_UPSTREAM_ERROR", message: "Slate request failed." }, requestId: res.locals.requestId });
    if (error instanceof SyntaxError && "body" in error) return sendValidationError(res, "Request body contains invalid JSON.");
    logger.error({ error }, "Unhandled request error");
    return res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "An unexpected error occurred." }, requestId: res.locals.requestId });
  });
  return app;
}

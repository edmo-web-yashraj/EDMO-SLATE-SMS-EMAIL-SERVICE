import pino from "pino";

export function createLogger(level: string) {
  return pino({
    level,
    redact: {
      paths: [
        "req.headers.authorization",
        "config.slate.password"
      ],
      censor: "[REDACTED]"
    }
  });
}

export type Logger = ReturnType<typeof createLogger>;

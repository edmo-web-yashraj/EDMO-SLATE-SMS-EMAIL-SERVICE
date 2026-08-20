import "dotenv/config";
import { z } from "zod";

const trustProxyFromString = z
  .string()
  .default("false")
  .refine(
    (value) => value === "false" || /^[1-9]\d*$/.test(value),
    "Must be false or a positive number of trusted proxy hops."
  )
  .transform((value) => (value === "false" ? false : Number(value)));

const cookieValue = z.string().refine((value) => !/[;\r\n]/.test(value), {
  message: "Must not contain semicolons or line breaks."
});

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  HOST: z.string().min(1).default("0.0.0.0"),
  PORT: z.coerce.number().int().min(1).max(65_535).default(3000),
  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
    .default("info"),
  TRUST_PROXY: trustProxyFromString,
  UNDERGRAD_EMAIL_SOURCE_FORMAT_URL: z.url(),
  UNDERGRAD_SMS_SOURCE_FORMAT_URL: z.url(),
  GRAD_EMAIL_SOURCE_FORMAT_URL: z.url(),
  GRAD_SMS_SOURCE_FORMAT_URL: z.url(),
  SLATE_SERVICE_USERNAME: z.string().trim().min(1).refine((value) => !value.includes(":"), {
    message: "Must not contain a colon when using Basic Authentication."
  }),
  SLATE_SERVICE_PASSWORD: z.string().min(16),
  API_KEY: z.string().min(32, "Must be at least 32 characters."),
  SLATE_COOKIE_UID_MANAGE: cookieValue.optional(),
  SLATE_COOKIE_NODE: cookieValue.optional(),
  SLATE_COOKIE_HASH: cookieValue.optional(),
  CORS_ALLOWED_ORIGINS: z.string().default(""),
  SLATE_TIMEOUT_MS: z.coerce.number().int().min(1_000).max(120_000).default(30_000),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1_000).default(60_000),
  RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(60)
});

export interface AppConfig {
  nodeEnv: "development" | "test" | "production";
  host: string;
  port: number;
  logLevel: "fatal" | "error" | "warn" | "info" | "debug" | "trace" | "silent";
  trustProxy: false | number;
  slate: {
    undergrad: {
      emailImportUrl: string;
      smsImportUrl: string;
    };
    grad: {
      emailImportUrl: string;
      smsImportUrl: string;
    };
    username: string;
    password: string;
    timeoutMs: number;
    cookies: {
      uidManage?: string;
      node?: string;
      hash?: string;
    };
  };
  apiKey: string;
  allowedOrigins: string[];
  rateLimit: {
    windowMs: number;
    max: number;
  };
}

function requireHttps(name: string, value: string, nodeEnv: string): void {
  const url = new URL(value);
  if (nodeEnv === "production" && url.protocol !== "https:") {
    throw new Error(`${name} must use HTTPS in production.`);
  }
}

export function loadConfig(environment: NodeJS.ProcessEnv = process.env): AppConfig {
  const result = envSchema.safeParse(environment);

  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration: ${issues}`);
  }

  const env = result.data;
  requireHttps("UNDERGRAD_EMAIL_SOURCE_FORMAT_URL", env.UNDERGRAD_EMAIL_SOURCE_FORMAT_URL, env.NODE_ENV);
  requireHttps("UNDERGRAD_SMS_SOURCE_FORMAT_URL", env.UNDERGRAD_SMS_SOURCE_FORMAT_URL, env.NODE_ENV);
  requireHttps("GRAD_EMAIL_SOURCE_FORMAT_URL", env.GRAD_EMAIL_SOURCE_FORMAT_URL, env.NODE_ENV);
  requireHttps("GRAD_SMS_SOURCE_FORMAT_URL", env.GRAD_SMS_SOURCE_FORMAT_URL, env.NODE_ENV);

  return {
    nodeEnv: env.NODE_ENV,
    host: env.HOST,
    port: env.PORT,
    logLevel: env.LOG_LEVEL,
    trustProxy: env.TRUST_PROXY,
    slate: {
      undergrad: {
        emailImportUrl: env.UNDERGRAD_EMAIL_SOURCE_FORMAT_URL,
        smsImportUrl: env.UNDERGRAD_SMS_SOURCE_FORMAT_URL
      },
      grad: {
        emailImportUrl: env.GRAD_EMAIL_SOURCE_FORMAT_URL,
        smsImportUrl: env.GRAD_SMS_SOURCE_FORMAT_URL
      },
      username: env.SLATE_SERVICE_USERNAME,
      password: env.SLATE_SERVICE_PASSWORD,
      timeoutMs: env.SLATE_TIMEOUT_MS,
      cookies: {
        ...(env.SLATE_COOKIE_UID_MANAGE ? { uidManage: env.SLATE_COOKIE_UID_MANAGE } : {}),
        ...(env.SLATE_COOKIE_NODE ? { node: env.SLATE_COOKIE_NODE } : {}),
        ...(env.SLATE_COOKIE_HASH ? { hash: env.SLATE_COOKIE_HASH } : {})
      }
    },
    apiKey: env.API_KEY,
    allowedOrigins: env.CORS_ALLOWED_ORIGINS.split(",")
      .map((origin) => origin.trim())
      .filter(Boolean),
    rateLimit: {
      windowMs: env.RATE_LIMIT_WINDOW_MS,
      max: env.RATE_LIMIT_MAX
    }
  };
}

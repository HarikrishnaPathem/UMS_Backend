import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  APP_NAME: z.string().default("UMS Backend"),

  APP_VERSION: z.string().default("1.0.0"),

  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),

  HOST: z.string().default("127.0.0.1"),

  PORT: z.coerce
    .number()
    .int()
    .min(1)
    .max(65535)
    .default(4000),

  API_PREFIX: z.string().default("/api/v1"),

  FRONTEND_URL: z.string().url(),

  DATABASE_URL: z.string().min(1),

  REDIS_ENABLED: z
    .enum(["true", "false"])
    .default("false")
    .transform((value) => value === "true"),

  REDIS_URL: z
    .string()
    .default("redis://localhost:6379"),

  LOG_LEVEL: z
    .enum([
      "fatal",
      "error",
      "warn",
      "info",
      "debug",
      "trace",
      "silent",
    ])
    .default("info"),

  SESSION_COOKIE_NAME: z
    .string()
    .default("ums_session"),

  SESSION_TTL_SECONDS: z.coerce
    .number()
    .int()
    .positive()
    .default(28800),

  OTP_LENGTH: z.coerce
    .number()
    .int()
    .min(6)
    .max(8)
    .default(6),

  OTP_EXPIRY_SECONDS: z.coerce
    .number()
    .int()
    .positive()
    .default(300),

  OTP_MAX_ATTEMPTS: z.coerce
    .number()
    .int()
    .positive()
    .default(5),

  OTP_RESEND_SECONDS: z.coerce
    .number()
    .int()
    .positive()
    .default(50),

  WEBAUTHN_RP_NAME: z.string().default("UMS"),

  WEBAUTHN_RP_ID: z.string().default("localhost"),

  WEBAUTHN_ORIGIN: z
    .string()
    .url()
    .default("http://localhost:5173"),
});

const result = envSchema.safeParse(process.env);

if (!result.success) {
  console.error(
    "Invalid environment configuration:",
    result.error.flatten().fieldErrors,
  );

  process.exit(1);
}

export const env = result.data;
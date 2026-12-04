
import "dotenv/config";
import { z } from "zod";

export const authConfigSchema = z
  .object({
    AUTH_JWT_SECRET: z.string().min(32),
    AUTH_OTP_SECRET: z.string().min(32),
    AUTH_RP_ID: z.string().default("localhost"),
    AUTH_ORIGIN: z.string().url().default("http://localhost:5173"),

    AUTH_EMAIL_PROVIDER: z.enum(["smtp", "resend", "mock"]).optional(),
    AUTH_EMAIL_MODE: z.enum(["mock", "smtp"]).optional(),

    SMTP_HOST: z.string().optional(),
    SMTP_PORT: z.coerce.number().default(587),
    SMTP_USER: z.string().optional(),
    SMTP_PASSWORD: z.string().optional(),
    SMTP_FROM: z.string().optional(),

    RESEND_API_KEY: z.string().optional(),
    RESEND_FROM: z.string().optional(),

    NODE_ENV: z.string().default("development"),
  })
  .superRefine((config, ctx) => {
    const provider =
      config.AUTH_EMAIL_PROVIDER ?? config.AUTH_EMAIL_MODE ?? "mock";

    if (provider === "mock" && config.NODE_ENV !== "development") {
      ctx.addIssue({
        code: "custom",
        path: ["AUTH_EMAIL_PROVIDER"],
        message: "Mock email is development only",
      });
    }

    if (provider === "smtp") {
      for (const key of [
        "SMTP_HOST",
        "SMTP_USER",
        "SMTP_PASSWORD",
        "SMTP_FROM",
      ] as const) {
        if (!config[key]?.trim()) {
          ctx.addIssue({
            code: "custom",
            path: [key],
            message: `${key} is required when SMTP mode is enabled`,
          });
        }
      }
    }
    if (provider === "resend") {
      for (const key of ["RESEND_API_KEY", "RESEND_FROM"] as const) {
        if (!config[key]?.trim()) {
          ctx.addIssue({
            code: "custom",
            path: [key],
            message: `${key} is required when the Resend email provider is selected`,
          });
        }
      }
    }
  });

export const authConfig = authConfigSchema
  .transform((config) => ({
    ...config,
    AUTH_EMAIL_PROVIDER:
      config.AUTH_EMAIL_PROVIDER ?? config.AUTH_EMAIL_MODE ?? "mock",
  }))
  .parse(process.env);

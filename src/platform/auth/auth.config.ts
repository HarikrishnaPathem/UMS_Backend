import "dotenv/config";
import { z } from "zod";
export const authConfig = z
  .object({
    AUTH_JWT_SECRET: z.string().min(32),
    AUTH_OTP_SECRET: z.string().min(32),
    AUTH_RP_ID: z.string().default("localhost"),
    AUTH_ORIGIN: z.string().url().default("http://localhost:5173"),
    AUTH_EMAIL_MODE: z.enum(["mock", "smtp"]).default("mock"),
    SMTP_HOST: z.string().optional(),
    SMTP_PORT: z.coerce.number().default(587),
    SMTP_USER: z.string().optional(),
    SMTP_PASSWORD: z.string().optional(),
    SMTP_FROM: z.string().optional(),
    NODE_ENV: z.string().default("development"),
  })
  .parse(process.env);
if (
  authConfig.AUTH_EMAIL_MODE === "mock" &&
  authConfig.NODE_ENV !== "development"
)
  throw new Error("Mock email is development only");

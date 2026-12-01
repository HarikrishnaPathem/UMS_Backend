import nodemailer from "nodemailer";

import { authConfig } from "../platform/auth/auth.config.js";

export const mailTransporter = nodemailer.createTransport({
  host: authConfig.SMTP_HOST,

  port: authConfig.SMTP_PORT,

  secure: authConfig.SMTP_PORT === 465,

  requireTLS: authConfig.SMTP_PORT !== 465,

  auth: {
    user: authConfig.SMTP_USER,
    pass: authConfig.SMTP_PASSWORD,
  },

  connectionTimeout: 10000,

  greetingTimeout: 10000,

  socketTimeout: 15000,
});

export async function verifyMailConnection(): Promise<void> {
  await mailTransporter.verify();
}
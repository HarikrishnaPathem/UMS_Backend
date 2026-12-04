import nodemailer from "nodemailer";

import { authConfig } from "../platform/auth/auth.config.js";

// Keep SMTP available for later restoration. Resend and mock modes do not
// create a Nodemailer transport or attempt an SMTP connection.
export const mailTransporter =
  authConfig.AUTH_EMAIL_PROVIDER === "smtp"
    ? nodemailer.createTransport({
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
      })
    : undefined;

export async function verifyMailConnection(): Promise<void> {
  if (!mailTransporter) {
    throw new Error(
      "SMTP verification is only available when AUTH_EMAIL_PROVIDER=smtp",
    );
  }

  await mailTransporter.verify();
}
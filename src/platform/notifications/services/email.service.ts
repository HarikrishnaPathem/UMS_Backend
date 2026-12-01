import { mailTransporter } from "../../../config/mail.js";

import { logger } from "../../../config/logger.js";

import { authConfig } from "../../auth/auth.config.js";

import { generateOtpTemplate } from "../templates/otp.template.js";

interface SendEmailOptions {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export async function sendEmail(
  options: SendEmailOptions,
): Promise<void> {
  const info = await mailTransporter.sendMail({
    from: authConfig.SMTP_FROM,
    to: options.to,
    subject: options.subject,
    html: options.html,
    text: options.text,
  });

  if (info.accepted.length === 0) {
    throw new Error("Email was not accepted");
  }

  logger.info(
    {
      messageId: info.messageId,
    },
    "Email submitted successfully",
  );
}


export async function sendOtpEmail(
  email: string,
  otp: string,
): Promise<void> {
  // Print OTP only in development, regardless of email mode.
  if (authConfig.NODE_ENV === "development") {
    console.info(`[DEV OTP] ${email}: ${otp}`);
  }

  // Mock mode: print OTP but do not send an email.
  if (authConfig.AUTH_EMAIL_MODE === "mock") {
    if (authConfig.NODE_ENV !== "development") {
      throw new Error("Mock email is development only");
    }

    return;
  }

  // SMTP mode: send the actual email.
  await sendEmail({
    to: email,
    subject: "UMS - Login Verification Code",
    html: generateOtpTemplate(otp),
    text: `
Your UMS verification code is: ${otp}

This code expires in 5 minutes.

Do not share this code with anyone.

UMS Support Team
    `.trim(),
  });
}
import { Resend } from "resend";
import { authConfig } from "../../auth/auth.config.js";
import { mailTransporter } from "../../../config/mail.js";
import { logger } from "../../../config/logger.js";
import { generateOtpTemplate } from "../templates/otp.template.js";

export interface SendEmailOptions {
  to: string;
  subject: string;
  html: string;
  text: string;
}

type EmailProviderConfig = Pick<
  typeof authConfig,
  | "AUTH_EMAIL_PROVIDER"
  | "RESEND_API_KEY"
  | "RESEND_FROM"
  | "SMTP_FROM"
  | "SMTP_PASSWORD"
>;

type ResendPayload = Parameters<Resend["emails"]["send"]>[0];
type ResendResult = ReturnType<Resend["emails"]["send"]>;
type ResendSend = (payload: ResendPayload) => ResendResult;
type SmtpSend = NonNullable<typeof mailTransporter>["sendMail"];

interface EmailServiceLogger {
  info(bindings: Record<string, unknown>, message: string): void;
  error(bindings: Record<string, unknown>, message: string): void;
}

interface EmailServiceDependencies {
  resendSend?: ResendSend;
  smtpSend?: SmtpSend;
  logger: EmailServiceLogger;
}

export class EmailDeliveryError extends Error {
  constructor() {
    super("Email delivery failed");
    this.name = "EmailDeliveryError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function safeErrorDetails(
  error: unknown,
  sensitiveValues: string[],
): Record<string, unknown> {
  const details = isRecord(error) ? error : {};
  const rawName =
    typeof details.name === "string"
      ? details.name
      : error instanceof Error
        ? error.name
        : "ProviderError";
  const rawMessage =
    typeof details.message === "string"
      ? details.message
      : error instanceof Error
        ? error.message
        : "Email provider request failed";

  const sanitize = (value: string, limit: number) => {
    let sanitized = value;
    for (const sensitiveValue of sensitiveValues) {
      if (sensitiveValue) {
        sanitized = sanitized.replaceAll(sensitiveValue, "[REDACTED]");
      }
    }
    return sanitized.replace(/\b\d{6}\b/g, "[REDACTED]").slice(0, limit);
  };

  const statusCode =
    typeof details.statusCode === "number"
      ? details.statusCode
      : typeof details.responseCode === "number"
        ? details.responseCode
        : undefined;

  return {
    errorName: sanitize(rawName, 100),
    errorMessage: sanitize(rawMessage, 500),
    ...(statusCode === undefined ? {} : { statusCode }),
  };
}

function createResendSend(): ResendSend | undefined {
  if (authConfig.AUTH_EMAIL_PROVIDER !== "resend") return undefined;

  const apiKey = authConfig.RESEND_API_KEY;
  if (!apiKey) {
    throw new Error(
      "RESEND_API_KEY is required when the Resend email provider is selected",
    );
  }

  const resend = new Resend(apiKey);
  return (payload) => resend.emails.send(payload);
}

export function createEmailService(
  config: EmailProviderConfig,
  dependencies: EmailServiceDependencies,
) {
  async function sendEmail(options: SendEmailOptions): Promise<void> {
    const provider = config.AUTH_EMAIL_PROVIDER;

    if (provider === "mock") {
      dependencies.logger.info({ provider }, "Mock email delivery selected");
      return;
    }

    const from = provider === "resend" ? config.RESEND_FROM : config.SMTP_FROM;
    const sensitiveValues = [
      config.RESEND_API_KEY,
      config.SMTP_PASSWORD,
      options.to,
      options.subject,
      options.html,
      options.text,
    ].filter((value): value is string => Boolean(value));

    if (!from) {
      dependencies.logger.error(
        {
          provider,
          errorName: "EmailConfigurationError",
          errorMessage: "The configured email sender address is missing",
        },
        "Email delivery failed",
      );
      throw new EmailDeliveryError();
    }

    if (provider === "resend") {
      if (!dependencies.resendSend) {
        dependencies.logger.error(
          {
            provider,
            errorName: "EmailConfigurationError",
            errorMessage: "The Resend client is unavailable",
          },
          "Email delivery failed",
        );
        throw new EmailDeliveryError();
      }

      let result: Awaited<ResendResult>;
      try {
        result = await dependencies.resendSend({
          from,
          to: options.to,
          subject: options.subject,
          html: options.html,
          text: options.text,
        });
      } catch (error) {
        dependencies.logger.error(
          { provider, ...safeErrorDetails(error, sensitiveValues) },
          "Email delivery failed",
        );
        throw new EmailDeliveryError();
      }

      if (result.error) {
        dependencies.logger.error(
          { provider, ...safeErrorDetails(result.error, sensitiveValues) },
          "Email delivery failed",
        );
        throw new EmailDeliveryError();
      }

      if (!result.data?.id) {
        dependencies.logger.error(
          {
            provider,
            errorName: "InvalidProviderResponse",
            errorMessage: "Resend returned no message ID",
          },
          "Email delivery failed",
        );
        throw new EmailDeliveryError();
      }

      dependencies.logger.info(
        { provider, messageId: result.data.id },
        "Email submitted successfully",
      );
      return;
    }

    if (!dependencies.smtpSend) {
      dependencies.logger.error(
        {
          provider,
          errorName: "EmailConfigurationError",
          errorMessage: "The SMTP transport is unavailable",
        },
        "Email delivery failed",
      );
      throw new EmailDeliveryError();
    }

    try {
      const info = await dependencies.smtpSend({
        from,
        to: options.to,
        subject: options.subject,
        html: options.html,
        text: options.text,
      });

      if (info.accepted.length === 0) {
        dependencies.logger.error(
          {
            provider,
            errorName: "NoRecipientsAccepted",
            errorMessage: "SMTP accepted no recipients",
          },
          "Email delivery failed",
        );
        throw new EmailDeliveryError();
      }

      dependencies.logger.info(
        { provider, messageId: info.messageId },
        "Email submitted successfully",
      );
    } catch (error) {
      if (error instanceof EmailDeliveryError) throw error;

      dependencies.logger.error(
        { provider, ...safeErrorDetails(error, sensitiveValues) },
        "Email delivery failed",
      );
      throw new EmailDeliveryError();
    }
  }

  async function sendOtpEmail(email: string, otp: string): Promise<void> {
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

  return { sendEmail, sendOtpEmail };
}

const activeSmtpTransporter = mailTransporter;
const configuredEmailService = createEmailService(authConfig, {
  resendSend: createResendSend(),
  smtpSend: activeSmtpTransporter
    ? (options) => activeSmtpTransporter.sendMail(options)
    : undefined,
  logger: {
    info: (bindings, message) => logger.info(bindings, message),
    error: (bindings, message) => logger.error(bindings, message),
  },
});

export const sendEmail = configuredEmailService.sendEmail;
export const sendOtpEmail = configuredEmailService.sendOtpEmail;

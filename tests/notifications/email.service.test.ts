import assert from "node:assert/strict";
import { test } from "node:test";

process.env.NODE_ENV = "development";
process.env.FRONTEND_URL = "http://localhost:5173";
process.env.DATABASE_URL = "postgres://localhost/ums_test";
process.env.AUTH_JWT_SECRET = "test-jwt-secret-that-is-at-least-32-chars";
process.env.AUTH_OTP_SECRET = "test-otp-secret-that-is-at-least-32-chars";
process.env.AUTH_EMAIL_PROVIDER = "mock";

const { authConfigSchema } = await import(
  "../../src/platform/auth/auth.config.js"
);
const { createEmailService, EmailDeliveryError } = await import(
  "../../src/platform/notifications/services/email.service.js"
);

interface LogEntry {
  level: "info" | "error";
  bindings: Record<string, unknown>;
  message: string;
}

function createTestLogger(entries: LogEntry[]) {
  return {
    info(bindings: Record<string, unknown>, message: string) {
      entries.push({ level: "info", bindings, message });
    },
    error(bindings: Record<string, unknown>, message: string) {
      entries.push({ level: "error", bindings, message });
    },
  };
}

const resendConfig = {
  AUTH_EMAIL_PROVIDER: "resend" as const,
  RESEND_API_KEY: "re_test_secret_value",
  RESEND_FROM: "UMS <no-reply@example.com>",
  SMTP_FROM: undefined,
  SMTP_PASSWORD: undefined,
};

test("sends regular email through Resend and logs its message ID", async () => {
  const entries: LogEntry[] = [];
  let sentPayload:
    | {
        from: string;
        to: string;
        subject: string;
        html: string;
        text: string;
      }
    | undefined;
  const service = createEmailService(resendConfig, {
    logger: createTestLogger(entries),
    resendSend: async (payload) => {
      sentPayload = payload;
      return {
        data: { id: "email_123" },
        error: null,
        headers: null,
      };
    },
  });

  await service.sendEmail({
    to: "user@example.com",
    subject: "Notice",
    html: "<p>Message body</p>",
    text: "Message body",
  });

  assert.deepEqual(sentPayload, {
    from: resendConfig.RESEND_FROM,
    to: "user@example.com",
    subject: "Notice",
    html: "<p>Message body</p>",
    text: "Message body",
  });
  assert.equal(entries.length, 1);
  assert.equal(entries[0]?.level, "info");
  assert.equal(entries[0]?.bindings.provider, "resend");
  assert.equal(entries[0]?.bindings.messageId, "email_123");
});

test("logs sanitized Resend provider errors and throws a delivery error", async () => {
  const entries: LogEntry[] = [];
  const otp = "438271";
  const recipient = "private-user@example.com";
  const emailBody = `Your code is ${otp}`;
  const apiKey = resendConfig.RESEND_API_KEY;
  const service = createEmailService(resendConfig, {
    logger: createTestLogger(entries),
    resendSend: async () => ({
      data: null,
      error: {
        name: "validation_error",
        message: `Rejected ${recipient}: ${emailBody}; key ${apiKey}`,
        statusCode: 422,
      },
      headers: null,
    }),
  });

  await assert.rejects(
    service.sendEmail({
      to: recipient,
      subject: "Sign in",
      html: `<p>${emailBody}</p>`,
      text: emailBody,
    }),
    EmailDeliveryError,
  );

  assert.equal(entries.length, 1);
  assert.equal(entries[0]?.level, "error");
  assert.equal(entries[0]?.bindings.provider, "resend");
  assert.equal(entries[0]?.bindings.errorName, "validation_error");
  assert.equal(entries[0]?.bindings.statusCode, 422);
  const logged = JSON.stringify(entries);
  assert.equal(logged.includes(otp), false);
  assert.equal(logged.includes(recipient), false);
  assert.equal(logged.includes(emailBody), false);
  assert.equal(logged.includes(apiKey), false);
});

test("preserves OTP sender, subject, template, and text content", async () => {
  const otp = "123456";
  const entries: LogEntry[] = [];
  let sentPayload:
    | {
        from: string;
        to: string;
        subject: string;
        html: string;
        text: string;
      }
    | undefined;
  const service = createEmailService(resendConfig, {
    logger: createTestLogger(entries),
    resendSend: async (payload) => {
      sentPayload = payload;
      return {
        data: { id: "email_otp_123" },
        error: null,
        headers: null,
      };
    },
  });

  await service.sendOtpEmail("user@example.com", otp);

  assert.equal(sentPayload?.to, "user@example.com");
  assert.equal(sentPayload?.subject, "UMS - Login Verification Code");
  assert.equal(sentPayload?.html.includes(otp), true);
  assert.equal(
    sentPayload?.text,
    `Your UMS verification code is: ${otp}\n\nThis code expires in 5 minutes.\n\nDo not share this code with anyone.\n\nUMS Support Team`,
  );
});

test("mock provider sends no email", async () => {
  const entries: LogEntry[] = [];
  let providerCalled = false;
  const service = createEmailService(
    {
      AUTH_EMAIL_PROVIDER: "mock",
      RESEND_API_KEY: undefined,
      RESEND_FROM: undefined,
      SMTP_FROM: undefined,
      SMTP_PASSWORD: undefined,
    },
    {
      logger: createTestLogger(entries),
      resendSend: async () => {
        providerCalled = true;
        return { data: null, error: null, headers: null };
      },
    },
  );

  await service.sendEmail({
    to: "user@example.com",
    subject: "Notice",
    html: "<p>Message</p>",
    text: "Message",
  });

  assert.equal(providerCalled, false);
  assert.equal(entries[0]?.bindings.provider, "mock");
});

test("rejects Resend configuration without a key or sender", () => {
  const result = authConfigSchema.safeParse({
    AUTH_JWT_SECRET: "test-jwt-secret-that-is-at-least-32-chars",
    AUTH_OTP_SECRET: "test-otp-secret-that-is-at-least-32-chars",
    AUTH_EMAIL_PROVIDER: "resend",
    RESEND_API_KEY: "",
    RESEND_FROM: "",
    NODE_ENV: "production",
  });

  assert.equal(result.success, false);
  if (!result.success) {
    const paths = result.error.issues.map((issue) => issue.path[0]);
    assert.equal(paths.includes("RESEND_API_KEY"), true);
    assert.equal(paths.includes("RESEND_FROM"), true);
  }
});

test("rejects mock provider in production", () => {
  const result = authConfigSchema.safeParse({
    AUTH_JWT_SECRET: "test-jwt-secret-that-is-at-least-32-chars",
    AUTH_OTP_SECRET: "test-otp-secret-that-is-at-least-32-chars",
    AUTH_EMAIL_PROVIDER: "mock",
    NODE_ENV: "production",
  });

  assert.equal(result.success, false);
  if (!result.success) {
    assert.equal(
      result.error.issues.some(
        (issue) => issue.message === "Mock email is development only",
      ),
      true,
    );
  }
});

import {
  createHmac,
  randomInt,
} from "node:crypto";
import { AppError } from "../../shared/errors/app-error.js";
import { logger } from "../../config/logger.js";
import { authConfig } from "./auth.config.js";
import {
  createOtpChallenge,
  findUserByEmail,
  invalidateOtpChallenge,
} from "./auth.repository.js";
import { sendOtpEmail } from "../notifications/services/email.service.js";
import type { OtpSendResponse } from "./auth.types.js";

const OTP_EXPIRY_SECONDS = 300;
const OTP_RESEND_COOLDOWN_SECONDS = 50;

export function createOtpMac(code: string): string {
  return createHmac("sha256", authConfig.AUTH_OTP_SECRET)
    .update(code)
    .digest("hex");
}

export async function sendLoginOtp(email: string): Promise<OtpSendResponse> {
  const user = await findUserByEmail(email);

  if (!user) {
    throw new AppError(
      404,
      "USER_NOT_FOUND",
      "User not found. Please contact your administrator.",
    );
  }

  if (!user.active) {
    throw new AppError(
      403,
      "ACCOUNT_INACTIVE",
      "Your account is inactive. Please contact your administrator.",
    );
  }

  const result = await createOtpChallenge(
    user.id,
    OTP_RESEND_COOLDOWN_SECONDS * 1000,
    new Date(Date.now() + OTP_EXPIRY_SECONDS * 1000),
    () => {
      const code = randomInt(1000000).toString().padStart(6, "0");
      return { code, secret: createOtpMac(code) };
    },
  );

  if (result.kind === "inactive") {
    throw new AppError(
      403,
      "ACCOUNT_INACTIVE",
      "Your account is inactive. Please contact your administrator.",
    );
  }

  if (result.kind === "created") {
    try {
      await sendOtpEmail(user.email, result.otp);
    } catch (error) {
      logger.error(
        { errorName: error instanceof Error ? error.name : "UnknownError" },
        "OTP email delivery failed",
      );

      try {
        await invalidateOtpChallenge(result.challengeId);
      } catch (invalidationError) {
        logger.error(
          {
            errorName:
              invalidationError instanceof Error
                ? invalidationError.name
                : "UnknownError",
          },
          "Failed to invalidate an undelivered OTP challenge",
        );
      }

      throw new AppError(
        503,
        "EMAIL_DELIVERY_FAILED",
        "Unable to deliver the verification code. Please try again later.",
      );
    }
  }

  return {
    challengeId: result.challengeId,
    expiresIn: OTP_EXPIRY_SECONDS,
    resendAfter: OTP_RESEND_COOLDOWN_SECONDS,
    message: "If eligible, a code will be sent.",
  };
}

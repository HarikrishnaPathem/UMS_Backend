import type { Request, Response } from "express";
import { sendOtpBodySchema } from "./auth.validation.js";
import { sendLoginOtp } from "./auth.service.js";

export async function sendOtpController(
  req: Request,
  res: Response,
): Promise<void> {
  const { email } = sendOtpBodySchema.parse(req.body);
  const data = await sendLoginOtp(email);

  res.json({ success: true, data });
}

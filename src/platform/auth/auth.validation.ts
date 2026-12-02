import { z } from "zod";

export const emailSchema = z
  .string()
  .trim()
  .email()
  .max(254)
  .transform((value) => value.toLowerCase());

export const idSchema = z.string().uuid();

export const sendOtpBodySchema = z.object({
  email: emailSchema,
});

/**
 * Validation schema for AcceptInvitation page
 */
import { z } from "zod";
import { strongPasswordSchema } from "@/lib/auth/password-schema";

export const setupSchema = z.object({
  password: strongPasswordSchema,
  confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"],
});

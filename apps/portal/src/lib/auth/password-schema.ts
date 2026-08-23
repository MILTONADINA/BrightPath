import { z } from "zod";

/**
 * Shared client-side password UX. This mirrors the NestJS PasswordPolicy, but
 * it is not an account-creation security boundary: Supabase Auth must enforce
 * the same policy server-side for direct sign-up and invitation acceptance.
 */
export const strongPasswordSchema = z
  .string()
  .min(12, "Password must be at least 12 characters")
  .regex(/[A-Z]/, "Password must contain an uppercase letter")
  .regex(/[a-z]/, "Password must contain a lowercase letter")
  .regex(/[0-9]/, "Password must contain a number")
  .regex(/[^A-Za-z0-9]/, "Password must contain a special character");

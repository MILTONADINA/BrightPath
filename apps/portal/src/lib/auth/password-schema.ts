import { z } from "zod";

export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_SPECIAL_CHARACTER_PATTERN = /[^A-Za-z0-9]/;

export function countPasswordSpecialCharacters(password: string): number {
  return [...password].filter((character) =>
    PASSWORD_SPECIAL_CHARACTER_PATTERN.test(character)
  ).length;
}

/**
 * Shared client-side password UX. This mirrors the NestJS PasswordPolicy, but
 * it is not an account-creation security boundary: Supabase Auth must enforce
 * the same policy server-side for direct sign-up and invitation acceptance.
 */
export const strongPasswordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `Password must be at least ${PASSWORD_MIN_LENGTH} characters`)
  .regex(/[A-Z]/, "Password must contain an uppercase letter")
  .regex(/[a-z]/, "Password must contain a lowercase letter")
  .regex(/[0-9]/, "Password must contain a number")
  .regex(PASSWORD_SPECIAL_CHARACTER_PATTERN, "Password must contain a special character");

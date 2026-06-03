/**
 * School admin signup - validation schema and types
 */

import { z } from "zod";

export interface SignupFormData {
  fullName: string;
  email: string;
  password: string;
  schoolName: string;
  schoolLevel: string;
  country: string;
  /** GDPR: user must accept the Privacy Policy + Terms before account creation. */
  acceptedTerms: boolean;
}

export type SetupType = "standalone" | "group";

export const signupSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters")
    .refine(
      (val) => val.trim().includes(" "),
      "Please enter your first and last name"
    ),
  email: z.string().trim().email("Please enter a valid email address"),
  password: z
    .string()
    .min(12, "Password must be at least 12 characters")
    .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
    .regex(/[a-z]/, "Password must contain at least one lowercase letter")
    .regex(/[0-9]/, "Password must contain at least one digit")
    .regex(
      /[!@#$%^&*(),.?":{}|<>]/,
      "Password must contain at least one special character"
    ),
  schoolName: z
    .string()
    .trim()
    .min(2, "School/organization name must be at least 2 characters"),
  country: z.string().min(1, "Please select a country"),
  schoolLevel: z.string().min(1, "Please select a school level"),
  acceptedTerms: z.literal(true, {
    errorMap: () => ({
      message: "You must accept the Privacy Policy and Terms of Service",
    }),
  }),
});

export function validateSignupForm(
  formData: SignupFormData
): { valid: true } | { valid: false; errors: Record<string, string> } {
  try {
    signupSchema.parse(formData);
    return { valid: true };
  } catch (error) {
    if (error instanceof z.ZodError) {
      const fieldErrors: Record<string, string> = {};
      if (Array.isArray(error.errors)) {
        error.errors.forEach((err) => {
          if (err.path[0]) {
            fieldErrors[err.path[0] as string] = err.message;
          }
        });
      }
      return { valid: false, errors: fieldErrors };
    }
    return { valid: false, errors: {} };
  }
}

/**
 * Map low-level auth errors to friendly messages.
 */
export function getFriendlyErrorMessage(error: unknown): string {
  const errorObj = error as { message?: string; status?: number; code?: string };
  const actualErrorMessage = errorObj.message?.toLowerCase() || "";
  const errorCode = errorObj.code || "";

  if (
    errorCode === "email_address_invalid" ||
    actualErrorMessage.includes("email_address_invalid")
  ) {
    return "Please enter a valid email address. Make sure it's properly formatted (e.g., user@example.com).";
  }
  if (
    actualErrorMessage.includes("invalid") ||
    actualErrorMessage.includes("password")
  ) {
    return "Please check your email and password.";
  }
  if (actualErrorMessage.includes("email")) {
    return "Please enter a valid email address.";
  }
  if (
    errorCode === "P0001" ||
    actualErrorMessage.includes("user must be authenticated")
  ) {
    return "Authentication required. Please check your email for a confirmation link and verify your account.";
  }
  return "Failed to create account. Please try again.";
}

import { z } from "zod";
import { strongPasswordSchema } from "@/lib/auth/password-schema";

export const createSignupSchema = (setupType: "standalone" | "group" | null) => {
  const baseSchema = z
    .object({
      firstName: z
        .string()
        .trim()
        .min(2, "First name must be at least 2 characters"),
      lastName: z
        .string()
        .trim()
        .min(2, "Last name must be at least 2 characters"),
      email: z.string().trim().email("Please enter a valid email address"),
      password: strongPasswordSchema,
      confirmPassword: z.string().min(1, "Please confirm your password"),
      schoolName:
        setupType === "standalone"
          ? z
            .string()
            .trim()
            .min(2, "School name must be at least 2 characters")
          : z.string().optional(),
      schoolType:
        setupType === "standalone"
          ? z.string().min(1, "Please select a school type")
          : z.string().optional(),
      country:
        setupType === "standalone"
          ? z.string().min(1, "Please select a country")
          : z.string().optional(),
    })
    .refine((data) => data.password === data.confirmPassword, {
      message: "Passwords do not match",
      path: ["confirmPassword"],
    });

  return baseSchema;
};

export type SignupFormData = z.infer<ReturnType<typeof createSignupSchema>>;

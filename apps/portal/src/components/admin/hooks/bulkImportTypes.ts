import { z } from "zod";
import { phoneSchema } from "@/lib/validation";

export const userSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(100),
  email: z.string().trim().email("Invalid email address").max(255),
  phone: z
    .string()
    .trim()
    .optional()
    .refine(
      (value) => !value || phoneSchema.safeParse(value).success,
      "Invalid phone number format (use E.164 format, e.g., +254712345678)"
    ),
  role: z.enum([
    "admin",
    "principal",
    "teacher",
    "exam_officer",
    "hod",
    "finance",
    "parent",
  ]),
});

export type UserRow = z.infer<typeof userSchema>;

export interface ImportError {
  row: number;
  error: string;
  data: Partial<UserRow>;
}

export interface ImportResult {
  success: number;
  failed: number;
  errors: ImportError[];
  credentials?: Array<{
    email: string;
    name: string;
    username: string;
    temporaryPassword: string;
  }>;
}

export interface ValidationIssue {
  row: number;
  field: string;
  message: string;
  severity: "error" | "warning";
}

export interface PreviewData {
  validUsers: UserRow[];
  validationIssues: ValidationIssue[];
  duplicateEmails: string[];
  duplicateUsernames: string[];
  principalExists: boolean;
  principalInImport: boolean;
}

export const BATCH_SIZE = 50;

export const generateTempPassword = (): string => {
  const chars =
    "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*";
  let password = "";
  for (let i = 0; i < 16; i++) {
    password += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return password;
};

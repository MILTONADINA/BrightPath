import { z } from "zod";
import { redeemableInvitationEmailSchema } from "@/lib/invitations/invitationEmail";

function isRealIsoDate(value: string): boolean {
  const parsed = new Date(`${value}T00:00:00Z`);
  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}

// CSV-friendly validation schemas (handle string dates, optional fields)
export const studentCSVSchema = z
  .object({
    full_name: z
      .string()
      .trim()
      .min(2, "Name must be at least 2 characters")
      .max(100),
    email: z
      .string()
      .trim()
      .email("Invalid email address")
      .max(255)
      .optional()
      .or(z.literal("")),
    phone: z
      .string()
      .trim()
      .regex(/^\+?[0-9\s-()]{8,20}$/, "Invalid phone number")
      .optional()
      .or(z.literal("")),
    date_of_birth: z
      .string()
      .optional()
      .transform((val) => {
        if (!val || val.trim() === "") return null;
        const date = new Date(val);
        return isNaN(date.getTime()) ? null : date.toISOString().split("T")[0];
      }),
    gender: z.enum(["male", "female", "other"]).optional().default("male"),
    admission_number: z
      .string()
      .trim()
      .min(3, "Admission number must be at least 3 characters")
      .max(50),
    admission_date: z
      .string()
      .optional()
      .transform((val) => {
        if (!val || val.trim() === "")
          return new Date().toISOString().split("T")[0];
        const date = new Date(val);
        return isNaN(date.getTime())
          ? new Date().toISOString().split("T")[0]
          : date.toISOString().split("T")[0];
      }),
    guardian_name: z
      .string()
      .trim()
      .min(2, "Guardian name must be at least 2 characters")
      .max(100)
      .optional()
      .or(z.literal("")),
    guardian_phone: z
      .string()
      .trim()
      .regex(/^\+?[0-9\s-()]{8,20}$/, "Invalid guardian phone number")
      .optional()
      .or(z.literal("")),
    guardian_email: z
      .string()
      .trim()
      .email("Invalid guardian email address")
      .max(255)
      .optional()
      .or(z.literal("")),
    guardian_relationship: z
      .string()
      .trim()
      .min(2, "Relationship must be specified")
      .max(50)
      .optional()
      .or(z.literal("")),
    medical_info: z.string().trim().max(1000).optional().or(z.literal("")),
  })
  .passthrough(); // Allow extra fields from CSV

export const staffCSVSchema = z
  .object({
    full_name: z
      .string()
      .trim()
      .min(2, "Name must be at least 2 characters")
      .max(100),
    email: redeemableInvitationEmailSchema.max(255),
    phone: z
      .string()
      .trim()
      .regex(/^\+?[0-9\s-()]{8,20}$/, "Invalid phone number")
      .optional()
      .or(z.literal("")),
    role: z.string().trim().min(1, "Role is required"),
    department_name: z.string().trim().optional().or(z.literal("")),
    hire_date: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Hire date must use YYYY-MM-DD")
      .refine(isRealIsoDate, "Hire date must be valid"),
    username: z.string().trim().optional().or(z.literal("")),
  })
  .passthrough();

export const courseCSVSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(2, "Course code must be at least 2 characters")
      .max(20),
    name: z
      .string()
      .trim()
      .min(2, "Course name must be at least 2 characters")
      .max(200),
    program: z.string().trim().optional().or(z.literal("")),
    department: z.string().trim().optional().or(z.literal("")),
    credits: z
      .string()
      .optional()
      .transform((val) => {
        if (!val || val.trim() === "") return undefined;
        const num = Number(val);
        return isNaN(num) ? undefined : num;
      }),
    description: z.string().trim().max(1000).optional().or(z.literal("")),
  })
  .passthrough();

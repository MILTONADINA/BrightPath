import { z } from "zod";

export const courseSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2, "Course code must be at least 2 characters")
    .max(20, "Course code must be less than 20 characters")
    .regex(/^[A-Z0-9-]+$/, "Course code can only contain uppercase letters, numbers, and hyphens"),

  name: z
    .string()
    .trim()
    .min(2, "Course name must be at least 2 characters")
    .max(200, "Course name must be less than 200 characters"),

  program: z
    .string()
    .trim()
    .optional()
    .or(z.literal("")),

  department: z
    .string()
    .trim()
    .optional()
    .or(z.literal("")),

  credits: z
    .number()
    .min(0, "Credits cannot be negative")
    .max(20, "Credits cannot exceed 20")
    .optional()
    .or(z.undefined()),

  description: z
    .string()
    .trim()
    .max(1000, "Description must be less than 1000 characters")
    .optional()
    .or(z.literal("")),
});

export type CourseFormData = z.infer<typeof courseSchema>;


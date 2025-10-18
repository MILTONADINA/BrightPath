import { z } from "zod";

export const studentSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(100, "Name must be less than 100 characters")
    .regex(/^[a-zA-Z\s'-]+$/, "Name can only contain letters, spaces, hyphens, and apostrophes"),
  
  email: z
    .string()
    .trim()
    .email("Invalid email address")
    .max(255, "Email must be less than 255 characters")
    .optional()
    .or(z.literal("")),
  
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9\s-()]{8,20}$/, "Invalid phone number")
    .optional()
    .or(z.literal("")),
  
  date_of_birth: z
    .date()
    .max(new Date(), "Date of birth cannot be in the future")
    .refine((date) => {
      const age = Math.floor((Date.now() - date.getTime()) / (365.25 * 24 * 60 * 60 * 1000));
      return age >= 3 && age <= 25;
    }, "Student must be between 3 and 25 years old"),
  
  gender: z.enum(["male", "female", "other"], {
    errorMap: () => ({ message: "Please select a valid gender" }),
  }),
  
  admission_number: z
    .string()
    .trim()
    .min(3, "Admission number must be at least 3 characters")
    .max(50, "Admission number must be less than 50 characters")
    .regex(/^[A-Z0-9-/]+$/, "Admission number can only contain uppercase letters, numbers, hyphens, and slashes"),
  
  admission_date: z
    .date()
    .max(new Date(), "Admission date cannot be in the future"),
  
  guardian_name: z
    .string()
    .trim()
    .min(2, "Guardian name must be at least 2 characters")
    .max(100, "Guardian name must be less than 100 characters")
    .regex(/^[a-zA-Z\s'-]+$/, "Guardian name can only contain letters, spaces, hyphens, and apostrophes"),
  
  guardian_phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9\s-()]{8,20}$/, "Invalid guardian phone number"),
  
  guardian_email: z
    .string()
    .trim()
    .email("Invalid guardian email address")
    .max(255, "Guardian email must be less than 255 characters")
    .optional()
    .or(z.literal("")),
  
  guardian_relationship: z
    .string()
    .trim()
    .min(2, "Relationship must be specified")
    .max(50, "Relationship must be less than 50 characters"),
  
  medical_info: z
    .string()
    .trim()
    .max(1000, "Medical info must be less than 1000 characters")
    .optional()
    .or(z.literal("")),
});

export type StudentFormData = z.infer<typeof studentSchema>;

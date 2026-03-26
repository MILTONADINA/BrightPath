import { z } from "zod";

// Blood group options matching DB constraint
export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const;

// Genotype options matching DB constraint
export const GENOTYPES = ['AA', 'AS', 'AC', 'SS', 'SC'] as const;

// Guardian relationship options matching DB constraint
export const GUARDIAN_RELATIONSHIPS = [
  'mother', 'father', 'guardian', 'grandmother', 'grandfather', 'aunt', 'uncle', 'sibling', 'other'
] as const;

// Nationality validation (ISO 3166-1 alpha-2 format)
const nationalityRegex = /^[A-Z]{2}$/;

export const studentSchema = z.object({
  // === Personal Information (Split Names) ===
  first_name: z
    .string()
    .trim()
    .min(1, "First name is required")
    .max(100, "First name must be less than 100 characters")
    .regex(/^[a-zA-Z\s'-]+$/, "First name can only contain letters, spaces, hyphens, and apostrophes"),
  
  middle_name: z
    .string()
    .trim()
    .max(100, "Middle name must be less than 100 characters")
    .regex(/^[a-zA-Z\s'-]*$/, "Middle name can only contain letters, spaces, hyphens, and apostrophes")
    .optional()
    .or(z.literal("")),
  
  last_name: z
    .string()
    .trim()
    .min(1, "Last name is required")
    .max(100, "Last name must be less than 100 characters")
    .regex(/^[a-zA-Z\s'-]+$/, "Last name can only contain letters, spaces, hyphens, and apostrophes"),

  preferred_name: z
    .string()
    .trim()
    .max(100, "Preferred name must be less than 100 characters")
    .optional()
    .or(z.literal("")),
  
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

  // === New Fields from DB Schema ===
  nationality: z
    .string()
    .trim()
    .regex(nationalityRegex, "Nationality must be a 2-letter country code (e.g., KE, NG)")
    .optional()
    .or(z.literal("")),

  national_id: z
    .string()
    .trim()
    .max(100, "National ID must be less than 100 characters")
    .optional()
    .or(z.literal("")),

  special_needs: z
    .string()
    .trim()
    .max(1000, "Special needs description must be less than 1000 characters")
    .optional()
    .or(z.literal("")),
  
  // === Admission Details ===
  admission_number: z
    .string()
    .trim()
    .min(3, "Admission number must be at least 3 characters")
    .max(50, "Admission number must be less than 50 characters")
    .regex(/^[A-Z0-9-/]+$/, "Admission number can only contain uppercase letters, numbers, hyphens, and slashes"),
  
  admission_date: z
    .date()
    .max(new Date(), "Admission date cannot be in the future"),
  
  // === Guardian Information (Split Names) ===
  guardian_title: z
    .enum(['Mr', 'Mrs', 'Ms', 'Dr', 'Prof', 'Rev'])
    .optional(),

  guardian_first_name: z
    .string()
    .trim()
    .min(1, "Guardian first name is required")
    .max(100, "Guardian first name must be less than 100 characters")
    .regex(/^[a-zA-Z\s'-]+$/, "Guardian first name can only contain letters"),

  guardian_last_name: z
    .string()
    .trim()
    .min(1, "Guardian last name is required")
    .max(100, "Guardian last name must be less than 100 characters")
    .regex(/^[a-zA-Z\s'-]+$/, "Guardian last name can only contain letters"),
  
  guardian_phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9\s-()]{8,20}$/, "Invalid guardian phone number"),

  guardian_phone_secondary: z
    .string()
    .trim()
    .regex(/^\+?[0-9\s-()]{8,20}$/, "Invalid secondary phone number")
    .optional()
    .or(z.literal("")),
  
  guardian_email: z
    .string()
    .trim()
    .email("Invalid guardian email address")
    .max(255, "Guardian email must be less than 255 characters")
    .optional()
    .or(z.literal("")),

  guardian_address: z
    .string()
    .trim()
    .max(500, "Address must be less than 500 characters")
    .optional()
    .or(z.literal("")),

  guardian_occupation: z
    .string()
    .trim()
    .max(255, "Occupation must be less than 255 characters")
    .optional()
    .or(z.literal("")),

  guardian_employer: z
    .string()
    .trim()
    .max(255, "Employer must be less than 255 characters")
    .optional()
    .or(z.literal("")),
  
  guardian_relationship: z.enum(GUARDIAN_RELATIONSHIPS, {
    errorMap: () => ({ message: "Please select a valid relationship" }),
  }),

  // === Structured Medical Information ===
  blood_group: z
    .enum(BLOOD_GROUPS)
    .optional(),

  genotype: z
    .enum(GENOTYPES)
    .optional(),

  known_allergies: z
    .string()
    .trim()
    .max(1000, "Allergies description must be less than 1000 characters")
    .optional()
    .or(z.literal("")),

  current_medications: z
    .string()
    .trim()
    .max(1000, "Medications description must be less than 1000 characters")
    .optional()
    .or(z.literal("")),

  medical_conditions: z
    .string()
    .trim()
    .max(1000, "Medical conditions description must be less than 1000 characters")
    .optional()
    .or(z.literal("")),

  disabilities: z
    .string()
    .trim()
    .max(1000, "Disabilities description must be less than 1000 characters")
    .optional()
    .or(z.literal("")),

  insurance_provider: z
    .string()
    .trim()
    .max(255, "Insurance provider must be less than 255 characters")
    .optional()
    .or(z.literal("")),

  insurance_policy_number: z
    .string()
    .trim()
    .max(100, "Policy number must be less than 100 characters")
    .optional()
    .or(z.literal("")),

  emergency_medical_contact: z
    .string()
    .trim()
    .max(255, "Emergency contact must be less than 255 characters")
    .optional()
    .or(z.literal("")),

  special_dietary_requirements: z
    .string()
    .trim()
    .max(500, "Dietary requirements must be less than 500 characters")
    .optional()
    .or(z.literal("")),
});

export type StudentFormData = z.infer<typeof studentSchema>;

// Helper to compute full name for display purposes
export function computeFullName(data: Pick<StudentFormData, 'first_name' | 'middle_name' | 'last_name'>): string {
  return [data.first_name, data.middle_name, data.last_name].filter(Boolean).join(' ');
}

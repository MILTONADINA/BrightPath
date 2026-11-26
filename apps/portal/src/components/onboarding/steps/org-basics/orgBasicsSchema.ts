import { z } from "zod";
import { isInstitutionLevel, type InstitutionLevel } from "@/lib/constants/institution-levels";

export const orgBasicsSchema = z.object({
  // Basic info
  orgName: z
    .string()
    .min(2, "Organization name must be at least 2 characters")
    .max(100),
  slug: z
    .string()
    .min(3, "Slug must be at least 3 characters")
    .regex(/^[a-z0-9-]+$/, "Slug can only contain lowercase letters, numbers, and hyphens"),
  countryPresetId: z.string().min(1, "Please select a country"),
  currency: z.string().min(3, "Please select a currency"),
  timezone: z.string().min(1, "Please select a timezone"),
  locale: z.string().min(1, "Please select a language"),

  // Contact details
  address: z.string().optional(),
  city: z.string().optional(),
  postalCode: z.string().optional(),
  phone: z
    .string()
    .optional()
    .refine(
      (val) => !val || /^\+?[1-9]\d{1,14}$/.test(val.replace(/[\s\-()]/g, "")),
      "Please enter a valid phone number (E.164 format recommended, e.g. +254722123456)"
    ),
  email: z
    .string()
    .email("Please enter a valid email address")
    .optional()
    .or(z.literal("")),
  website: z
    .string()
    .url("Please enter a valid URL (e.g. https://example.com)")
    .optional()
    .or(z.literal("")),

  // School characteristics
  // schools.level of the school leaf (closed vocabulary, required).
  institutionLevel: z.custom<InstitutionLevel>(
    (value) => isInstitutionLevel(value),
    "Please select the institution level",
  ),
  curriculum: z.string().optional(),
  boardingType: z.enum(["day", "boarding", "mixed"]).optional(),
  gender: z.enum(["co-ed", "boys", "girls"]).optional(),
  capacity: z
    .number()
    .int("Capacity must be a whole number")
    .positive("Capacity must be greater than 0")
    .max(50000, "Capacity seems unusually high, please verify")
    .optional()
    .or(z.literal(0).transform(() => undefined)),

  // Optional additional fields
  principalName: z.string().optional(),
  establishedYear: z
    .number()
    .int("Year must be a whole number")
    .min(1800, "Year seems too old")
    .max(new Date().getFullYear(), "Year cannot be in the future")
    .optional()
    .or(z.literal(0).transform(() => undefined)),
});

export type OrgBasicsForm = z.infer<typeof orgBasicsSchema>;

export interface CountryPreset {
  id: string;
  name: string;
}

export const INSTITUTION_LEVELS = [
  { value: "pre-primary", label: "Pre-Primary / Kindergarten" },
  { value: "primary", label: "Primary School" },
  { value: "junior-secondary", label: "Junior Secondary / Middle School" },
  { value: "secondary", label: "Secondary School / High School" },
  { value: "tvet", label: "TVET / Vocational College" },
  { value: "tertiary", label: "Tertiary College" },
  { value: "university", label: "University" },
  { value: "postgraduate", label: "Postgraduate Institution" },
] as const;

export type InstitutionLevel = (typeof INSTITUTION_LEVELS)[number]["value"];

/** True only for a value of the closed vocabulary (backend IsIn mirror). */
export function isInstitutionLevel(value: unknown): value is InstitutionLevel {
  return INSTITUTION_LEVELS.some((level) => level.value === value);
}

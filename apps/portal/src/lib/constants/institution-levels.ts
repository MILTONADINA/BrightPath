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

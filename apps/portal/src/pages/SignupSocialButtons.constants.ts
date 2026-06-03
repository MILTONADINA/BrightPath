/**
 * Constants for SignupSocialButtons (school level + country options).
 * Extracted to keep the .tsx file as a component-only export
 * (required by react-refresh/only-export-components).
 */

import { AFRICAN_COUNTRY_MAPPINGS } from "@/lib/constants/countryMappings";

export const SCHOOL_LEVELS = [
  { value: "pre_primary", label: "Pre-Primary" },
  { value: "primary", label: "Primary" },
  { value: "secondary", label: "Secondary" },
  { value: "tertiary", label: "Tertiary/University" },
  { value: "vocational", label: "TVET/Vocational" },
  { value: "combined", label: "Combined" },
];

export const COUNTRIES = Object.values(AFRICAN_COUNTRY_MAPPINGS).sort((a, b) =>
  a.name.localeCompare(b.name)
);

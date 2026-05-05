/**
 * Types and constants for ApplicationDialog.
 * Extracted to keep the .tsx file as a component-only export
 * (required by react-refresh/only-export-components).
 */

export const COUNTRY_OPTIONS = [
  { value: "Kenya", label: "Kenya" },
  { value: "Uganda", label: "Uganda" },
  { value: "Tanzania", label: "Tanzania" },
  { value: "Rwanda", label: "Rwanda" },
  { value: "South Africa", label: "South Africa" },
  { value: "United Kingdom", label: "United Kingdom" },
  { value: "United States", label: "United States" },
  { value: "Canada", label: "Canada" },
  { value: "Australia", label: "Australia" },
  { value: "Germany", label: "Germany" },
];

export interface ApplicationFormData {
  studentId: string;
  universityName: string;
  country: string;
  applicationDate: string;
  programApplied: string;
  applicationRef: string;
}

export const EMPTY_APPLICATION_FORM = (dateStr: string): ApplicationFormData => ({
  studentId: "",
  universityName: "",
  country: "",
  applicationDate: dateStr,
  programApplied: "",
  applicationRef: "",
});

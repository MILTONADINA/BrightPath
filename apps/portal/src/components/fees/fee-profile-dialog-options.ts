import type { CreateFeeStructureInput } from "@/lib/api/financial/types";

export const FEE_PROFILE_CATEGORIES: CreateFeeStructureInput["category"][] = [
  "tuition", "boarding", "transport", "activity", "exam", "uniform",
  "books", "lunch", "miscellaneous",
];

export function isFeeProfileCategory(
  value: string,
): value is CreateFeeStructureInput["category"] {
  return FEE_PROFILE_CATEGORIES.some((category) => category === value);
}

export const FEE_PROFILE_FREQUENCIES: Array<{
  value: CreateFeeStructureInput["billing_frequency"];
  label: string;
}> = [
  { value: "one_time", label: "One Time" },
  { value: "per_term", label: "Per Term" },
  { value: "per_semester", label: "Per Semester" },
  { value: "annual", label: "Annual" },
  { value: "monthly", label: "Monthly" },
];

export function isFeeProfileFrequency(
  value: string,
): value is CreateFeeStructureInput["billing_frequency"] {
  return FEE_PROFILE_FREQUENCIES.some((frequency) => frequency.value === value);
}

export type Step = "upload" | "map-preview" | "validate";
export type EntityType = "students" | "staff";

export interface FieldMapping {
  [targetField: string]: string;
}

export interface ValidationError {
  row: number;
  field: string;
  message: string;
  value?: unknown;
}

export interface ValidationResult {
  valid: boolean;
  totalRows: number;
  validRows: number;
  invalidRows: number;
  errors: ValidationError[];
  duplicates: Array<{ row: number; type: string; key: string }>;
  warnings: Array<{ row: number; message: string }>;
  errorsTotal: number;
  warningsTotal: number;
  errorsTruncated: boolean;
  warningsTruncated: boolean;
}

export const REQUIRED_FIELDS: Record<EntityType, string[]> = {
  // date_of_birth/gender are NOT-NULL on the students table (bulk-import-execute
  // rejects rows missing either), so they must be mapped, not optional.
  students: ["full_name", "admission_number", "date_of_birth", "gender"],
  // importStaff (bulk-import-execute) throws on a blank email/date_of_birth/
  // gender/phone before any insert, so they must be mapped, not optional —
  // otherwise the wizard green-lights a batch that execute rejects wholesale.
  staff: ["full_name", "role", "email", "date_of_birth", "gender", "phone"],
};

export const OPTIONAL_FIELDS: Record<EntityType, string[]> = {
  students: [
    "middle_name",
    "preferred_name",
    "nationality",
    "national_id",
    "special_needs",
    "enrollment_date",
    "guardian_name",
    "guardian_title",
    "guardian_phone",
    "guardian_phone_secondary",
    "guardian_email",
    "guardian_address",
    "guardian_occupation",
    "guardian_employer",
    "guardian_relationship",
    "blood_group",
    "genotype",
    "known_allergies",
    "current_medications",
    "medical_conditions",
    "disabilities",
    "insurance_provider",
    "insurance_policy_number",
    "emergency_medical_contact",
    "special_dietary_requirements",
    "class_section_id",
    "academic_year_id",
  ],
  staff: ["department_name", "hire_date"],
};

export const FIELD_ALIASES: Record<string, string[]> = {
  full_name: ["name", "student name", "staff name"],
  admission_number: ["admission no", "adm no", "student id"],
  date_of_birth: ["dob", "birth date"],
  guardian_name: ["parent name", "guardian", "parent"],
  guardian_phone: ["parent phone", "guardian contact"],
  guardian_email: ["parent email"],
  department_name: ["department", "dept"],
};

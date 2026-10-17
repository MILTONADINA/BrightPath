/**
 * Student creation contract + form mapping.
 *
 * `CreateStudentInput` mirrors the backend `CreateStudentDto` whitelist exactly.
 * `organization_id`/`tenant_id` are intentionally absent: they are derived
 * server-side from the authenticated user, so the client can never spoof a
 * tenant. `toCreateStudentInput` translates the loose UI form shape into this
 * contract, dropping the keys the backend rejects (full_name, admission_date,
 * guardian_name, medical_info) via `forbidNonWhitelisted`.
 */

export interface CreateStudentInput {
  first_name: string;
  middle_name?: string;
  last_name: string;
  preferred_name?: string;
  admission_number?: string;
  date_of_birth: string;
  gender: 'male' | 'female' | 'other';
  nationality?: string;
  national_id?: string;
  email?: string;
  phone?: string;
  enrollment_date: string;
  special_needs?: string;
  // Structured guardian fields (match CreateStudentDto whitelist)
  guardian_first_name?: string;
  guardian_last_name?: string;
  guardian_phone?: string;
  guardian_email?: string;
  guardian_relationship?: string;
  // Academic assignment
  class_section_id?: string;
  academic_year_id?: string;
}

/**
 * Loose, UI-friendly shape produced by the Add Student form before mapping.
 * Keys here (full_name, admission_date, guardian_name, medical_info) are NOT
 * accepted by the backend DTO — `toCreateStudentInput` translates them.
 */
export interface StudentFormValues {
  full_name: string;
  email?: string;
  phone?: string;
  date_of_birth: string;
  gender: 'male' | 'female' | 'other';
  admission_number: string;
  admission_date: string;
  guardian_name?: string;
  guardian_phone?: string;
  guardian_email?: string;
  guardian_relationship?: string;
  medical_info?: string;
  class_section_id?: string;
  academic_year_id?: string;
}

/**
 * Splits a free-text full name into first/last. The last whitespace-delimited
 * token becomes last_name; everything before it is first_name. A single token
 * becomes first_name with an empty last_name.
 */
export function splitFullName(fullName: string): {
  first_name: string;
  last_name: string;
} {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { first_name: '', last_name: '' };
  if (parts.length === 1) return { first_name: parts[0], last_name: '' };
  return {
    first_name: parts.slice(0, -1).join(' '),
    last_name: parts[parts.length - 1],
  };
}

/**
 * Maps the Add Student form values to the exact CreateStudentDto whitelist.
 * Drops empty optional fields so the payload stays minimal and never carries
 * unknown keys (the backend uses forbidNonWhitelisted).
 */
export function toCreateStudentInput(values: StudentFormValues): CreateStudentInput {
  const { first_name, last_name } = splitFullName(values.full_name);
  const guardian = values.guardian_name ? splitFullName(values.guardian_name) : null;
  if (Boolean(values.class_section_id) !== Boolean(values.academic_year_id)) {
    throw new Error('Class section and academic year must be provided together');
  }
  const input: CreateStudentInput = {
    first_name,
    last_name,
    admission_number: values.admission_number,
    date_of_birth: values.date_of_birth,
    gender: values.gender,
    enrollment_date: values.admission_date,
  };
  if (values.email) input.email = values.email;
  if (values.phone) input.phone = values.phone;
  if (values.medical_info) input.special_needs = values.medical_info;
  if (guardian?.first_name) input.guardian_first_name = guardian.first_name;
  if (guardian?.last_name) input.guardian_last_name = guardian.last_name;
  if (values.guardian_phone) input.guardian_phone = values.guardian_phone;
  if (values.guardian_email) input.guardian_email = values.guardian_email;
  if (values.guardian_relationship) input.guardian_relationship = values.guardian_relationship;
  if (values.class_section_id && values.academic_year_id) {
    input.class_section_id = values.class_section_id;
    input.academic_year_id = values.academic_year_id;
  }
  return input;
}

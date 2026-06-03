/**
 * Types and helpers for DepartmentFormDialog.
 * Extracted to keep the .tsx file as a component-only export
 * (required by react-refresh/only-export-components).
 */

const CODE_PATTERN = /^[A-Z0-9]+$/;

export interface DepartmentFormData {
  name: string;
  code: string;
  faculty_id: string;
}

export interface FormErrors {
  name?: string;
  code?: string;
  faculty_id?: string;
}

export function validateDepartmentForm(data: DepartmentFormData): FormErrors {
  const errors: FormErrors = {};

  const trimmedName = data.name.trim();
  const trimmedCode = data.code.trim();

  if (!trimmedName) {
    errors.name = "Department name is required";
  } else if (trimmedName.length < 3) {
    errors.name = "Department name must be at least 3 characters";
  }

  if (!trimmedCode) {
    errors.code = "Code is required";
  } else if (!CODE_PATTERN.test(trimmedCode)) {
    errors.code = "Code must contain only uppercase letters and numbers";
  } else if (trimmedCode.length < 2) {
    errors.code = "Code must be at least 2 characters";
  }

  if (!data.faculty_id) {
    errors.faculty_id = "Please select a faculty";
  }

  return errors;
}

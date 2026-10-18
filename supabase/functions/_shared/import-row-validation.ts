import type { ImportType } from "./import-contract.ts";
import { isMissingImportValue, isStrictIsoDate } from "./import-date.ts";

export interface ImportValidationIssue {
  row: number;
  field: string;
  message: string;
  value?: unknown;
}

export interface ImportRowValidation {
  errors: ImportValidationIssue[];
  warnings: ImportValidationIssue[];
  validRows: number;
  invalidRows: number;
}

const REQUIRED_FIELDS: Record<"students" | "staff" | "parents", string[]> = {
  students: ["full_name", "admission_number", "date_of_birth", "gender"],
  staff: ["full_name", "role", "email", "date_of_birth", "gender", "phone"],
  parents: ["full_name", "email", "phone", "student_admission_number"],
};

const VALID_FIELDS: Record<"students" | "staff" | "parents", Set<string>> = {
  students: new Set([
    "full_name",
    "first_name",
    "last_name",
    "admission_number",
    "date_of_birth",
    "gender",
    "class_id",
    "enrollment_date",
    "guardian_name",
    "guardian_phone",
    "guardian_email",
    "guardian_relationship",
    "parent_email",
    "parent_phone",
  ]),
  staff: new Set([
    "full_name",
    "first_name",
    "last_name",
    "email",
    "phone",
    "role",
    "department",
    "department_name",
    "employee_id",
    "staff_number",
    "employee_type",
    "designation",
    "hire_date",
    "date_of_birth",
    "gender",
  ]),
  parents: new Set([
    "full_name",
    "first_name",
    "last_name",
    "email",
    "phone",
    "student_admission_number",
    "relationship",
  ]),
};

const UNSUPPORTED_STUDENT_CONTACT_FIELDS = new Set([
  "email",
  "phone",
  "address",
]);

function present(value: unknown): boolean {
  return !isMissingImportValue(value);
}

function issue(
  row: number,
  field: string,
  message: string,
  value?: unknown,
): ImportValidationIssue {
  return value === undefined
    ? { row, field, message }
    : { row, field, message, value };
}

/** One deterministic contract shared by preflight, dry-run, and execution. */
export function validateImportRows(
  type: ImportType | undefined,
  data: readonly Record<string, unknown>[],
  tenantCalendarDay: string,
  options: { skipDuplicates?: boolean } = {},
): ImportRowValidation {
  const errors: ImportValidationIssue[] = [];
  const warnings: ImportValidationIssue[] = [];
  const invalid = new Set<number>();
  if (type !== "students" && type !== "staff" && type !== "parents") {
    return {
      errors: [issue(0, "entityType", "Import type is not supported")],
      warnings,
      validRows: 0,
      invalidRows: data.length,
    };
  }

  const addError = (index: number, next: ImportValidationIssue) => {
    invalid.add(index);
    errors.push(next);
  };

  for (let index = 0; index < data.length; index++) {
    const row = data[index];
    const sourceRow = index + 2; // spreadsheet line; line 1 is the header
    if (!row || typeof row !== "object" || Array.isArray(row)) {
      addError(index, issue(sourceRow, "row", "Row must be an object"));
      continue;
    }

    for (const field of REQUIRED_FIELDS[type]) {
      if (!present(row[field])) {
        addError(
          index,
          issue(
            sourceRow,
            field,
            `Required field "${field}" is missing or empty`,
          ),
        );
      }
    }

    if (
      present(row.email) &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(row.email).trim())
    ) {
      addError(
        index,
        issue(sourceRow, "email", "Invalid email format", row.email),
      );
    }
    if (present(row.phone) && !/^[\d\s+()-]{7,20}$/.test(String(row.phone))) {
      warnings.push(
        issue(sourceRow, "phone", "Phone format may be incorrect", row.phone),
      );
    }

    if (present(row.date_of_birth)) {
      if (!isStrictIsoDate(row.date_of_birth)) {
        addError(
          index,
          issue(
            sourceRow,
            "date_of_birth",
            "Invalid date format (use YYYY-MM-DD)",
            row.date_of_birth,
          ),
        );
      } else if (String(row.date_of_birth).trim() > tenantCalendarDay) {
        addError(
          index,
          issue(
            sourceRow,
            "date_of_birth",
            "Date of birth cannot be in the future",
            row.date_of_birth,
          ),
        );
      }
    }

    for (
      const field of type === "staff"
        ? ["hire_date"]
        : type === "students"
        ? ["enrollment_date"]
        : []
    ) {
      if (present(row[field]) && !isStrictIsoDate(row[field])) {
        addError(
          index,
          issue(
            sourceRow,
            field,
            `Invalid date format for ${field} (use YYYY-MM-DD)`,
            row[field],
          ),
        );
      }
    }

    for (const field of Object.keys(row)) {
      if (
        type === "students" && UNSUPPORTED_STUDENT_CONTACT_FIELDS.has(field)
      ) {
        addError(
          index,
          issue(
            sourceRow,
            field,
            `Field "${field}" is not supported by student import`,
          ),
        );
      } else if (!VALID_FIELDS[type].has(field)) {
        warnings.push(issue(sourceRow, field, "Unknown field will be ignored"));
      }
    }
  }

  if (!options.skipDuplicates && (type === "staff" || type === "parents")) {
    const rowsByIdentity = new Map<string, number[]>();
    data.forEach((row, index) => {
      if (!present(row?.email)) return;
      const email = String(row.email).trim().toLowerCase();
      // One guardian legitimately relates to several children. Parent rows are
      // duplicates only when BOTH normalized principal and child are repeated;
      // staff identities remain one row per normalized email.
      const key = type === "parents"
        ? `${email}:${
          String(row.student_admission_number ?? "").trim().toUpperCase()
        }`
        : email;
      rowsByIdentity.set(key, [...(rowsByIdentity.get(key) ?? []), index]);
    });
    for (const [identity, indexes] of rowsByIdentity) {
      if (indexes.length < 2) continue;
      for (const index of indexes) {
        addError(
          index,
          issue(
            index + 2,
            "email",
            `Duplicate import identity: ${identity}`,
            identity,
          ),
        );
      }
    }
  }

  return {
    errors,
    warnings,
    validRows: data.length - invalid.size,
    invalidRows: invalid.size,
  };
}

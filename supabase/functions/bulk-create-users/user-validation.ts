import { isStrictIsoDate } from "../_shared/import-date.ts";

export type BulkUserRole = "student" | "parent";

export interface UserRecord {
  email: string;
  full_name: string;
  role: BulkUserRole;
  phone?: string;
  admission_number?: string;
  date_of_birth?: string;
  gender?: string;
  metadata?: Record<string, unknown>;
}

export interface BulkUserValidation {
  valid: UserRecord[];
  errors: Array<{ email: string; error: string }>;
}

const ALLOWED_ROLES = new Set<BulkUserRole>([
  "student",
  "parent",
]);

function requiredString(
  record: Record<string, unknown>,
  field: string,
): string {
  const value = record[field];
  if (typeof value !== "string") throw new Error(`${field} must be a string`);
  const normalized = value.trim();
  if (!normalized) throw new Error(`${field} is required`);
  return normalized;
}

function optionalString(
  record: Record<string, unknown>,
  field: string,
): string | undefined {
  const value = record[field];
  if (value === undefined || value === null || value === "") return undefined;
  if (typeof value !== "string") throw new Error(`${field} must be a string`);
  const normalized = value.trim();
  return normalized || undefined;
}

function recordEmail(value: unknown): string {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return "unknown";
  }
  const email = (value as Record<string, unknown>).email;
  return typeof email === "string" && email.trim() ? email.trim() : "unknown";
}

function normalizeUserRecord(
  value: unknown,
  tenantCalendarDay: string,
  organizationId: string | null,
): UserRecord {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("User record must be an object");
  }
  const record = value as Record<string, unknown>;
  if ("username" in record) {
    throw new Error(
      "username is not supported here; use the canonical username setup flow",
    );
  }
  const role = requiredString(record, "role");
  if (!ALLOWED_ROLES.has(role as BulkUserRole)) {
    throw new Error("role is not supported");
  }

  const normalized: UserRecord = {
    email: requiredString(record, "email"),
    full_name: requiredString(record, "full_name"),
    role: role as BulkUserRole,
  };

  for (
    const field of [
      "phone",
      "admission_number",
      "date_of_birth",
      "gender",
    ] as const
  ) {
    const fieldValue = optionalString(record, field);
    if (fieldValue !== undefined) normalized[field] = fieldValue;
  }

  if (record.metadata !== undefined) {
    if (
      !record.metadata || typeof record.metadata !== "object" ||
      Array.isArray(record.metadata)
    ) {
      throw new Error("metadata must be an object");
    }
    normalized.metadata = record.metadata as Record<string, unknown>;
  }

  if (normalized.role === "student" && normalized.admission_number) {
    if (!organizationId) {
      throw new Error("No organization for tenant");
    }
    if (normalized.full_name.split(/\s+/).filter(Boolean).length < 2) {
      throw new Error("Student full_name must include first and last name");
    }
    if (!normalized.date_of_birth) {
      throw new Error("date_of_birth is required for an admitted student");
    }
    if (!normalized.gender) {
      throw new Error("gender is required for an admitted student");
    }
    if (!isStrictIsoDate(normalized.date_of_birth)) {
      throw new Error(
        "date_of_birth must be a valid date in YYYY-MM-DD format",
      );
    }
    if (normalized.date_of_birth > tenantCalendarDay) {
      throw new Error("date_of_birth cannot be in the future");
    }
  }

  return normalized;
}

/** Validate and normalize every record before the caller starts any writes. */
export function validateBulkUserBatch(
  users: unknown[],
  tenantCalendarDay = "9999-12-31",
  organizationId: string | null = "test-organization",
): BulkUserValidation {
  const result: BulkUserValidation = { valid: [], errors: [] };
  for (const value of users) {
    try {
      result.valid.push(
        normalizeUserRecord(value, tenantCalendarDay, organizationId),
      );
    } catch (error) {
      result.errors.push({
        email: recordEmail(value),
        error: error instanceof Error ? error.message : "Invalid user record",
      });
    }
  }
  return result;
}

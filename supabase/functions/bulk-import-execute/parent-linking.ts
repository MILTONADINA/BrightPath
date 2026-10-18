import { resolvePersonName } from "../_shared/import-contract.ts";

function requiredString(value: unknown, field: string): string {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`${field} is required`);
  }
  return value.trim();
}

export interface ParentLinkInput {
  admissionNumber: string;
  phone: string;
  firstName: string;
  lastName: string;
  relationship: string;
}

export function requireParentLinkInput(
  row: Record<string, unknown>,
): ParentLinkInput {
  const admissionNumber = requiredString(
    row.student_admission_number,
    "student_admission_number",
  );
  const phone = requiredString(row.phone, "phone");
  const { firstName, lastName } = resolvePersonName(row);
  if (!firstName) throw new Error("full_name (or first_name) is required");
  return {
    admissionNumber,
    phone,
    firstName,
    lastName,
    relationship:
      typeof row.relationship === "string" && row.relationship.trim()
        ? row.relationship.trim()
        : "guardian",
  };
}

export function buildGuardianRow(
  input: ParentLinkInput,
  identity: { tenantId: string; userId: string; email: string },
): Record<string, unknown> {
  return {
    tenant_id: identity.tenantId,
    user_id: identity.userId,
    first_name: input.firstName,
    last_name: input.lastName,
    phone_primary: input.phone,
    email: identity.email,
  };
}

export function buildStudentGuardianRow(
  input: ParentLinkInput,
  identity: {
    tenantId: string;
    studentId: string;
    guardianId: string;
  },
): Record<string, unknown> {
  return {
    tenant_id: identity.tenantId,
    student_id: identity.studentId,
    guardian_id: identity.guardianId,
    relationship: input.relationship,
    is_primary_contact: true,
    is_emergency_contact: true,
    can_pickup: true,
  };
}

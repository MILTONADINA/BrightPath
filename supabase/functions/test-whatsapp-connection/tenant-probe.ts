export interface WhatsAppRoleRow {
  role?: string | null;
}

const TENANT_WHATSAPP_ADMIN_ROLES = new Set([
  "admin",
  "school_admin",
  "principal",
]);

export function canProbeTenantWhatsApp(
  roles: WhatsAppRoleRow[] | null | undefined,
): boolean {
  return (roles ?? []).some((row) =>
    typeof row.role === "string" &&
    TENANT_WHATSAPP_ADMIN_ROLES.has(row.role.trim().toLowerCase())
  );
}

export type WhatsAppProbeCredentials =
  | {
    kind: "submitted" | "platform";
    accessToken: string;
    phoneNumberId: string;
  }
  | { kind: "invalid" | "unconfigured" };

function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object"
    ? value as Record<string, unknown>
    : {};
}

function nonEmptyString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Prefer credentials explicitly submitted by the tenant dialog. Supplying
 * only one field is invalid and must never silently switch the probe to the
 * unrelated platform credential.
 */
export function selectWhatsAppProbeCredentials(
  bodyValue: unknown,
  platform: { accessToken?: string | null; phoneNumberId?: string | null },
): WhatsAppProbeCredentials {
  const body = record(bodyValue);
  const hasSubmittedField = Object.hasOwn(body, "access_token") ||
    Object.hasOwn(body, "phone_number_id");
  const submittedToken = nonEmptyString(body.access_token);
  const submittedPhone = nonEmptyString(body.phone_number_id);

  if (hasSubmittedField) {
    if (!submittedToken || !submittedPhone) return { kind: "invalid" };
    return {
      kind: "submitted",
      accessToken: submittedToken,
      phoneNumberId: submittedPhone,
    };
  }

  const platformToken = nonEmptyString(platform.accessToken);
  const platformPhone = nonEmptyString(platform.phoneNumberId);
  if (!platformToken || !platformPhone) return { kind: "unconfigured" };
  return {
    kind: "platform",
    accessToken: platformToken,
    phoneNumberId: platformPhone,
  };
}

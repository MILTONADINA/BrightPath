// INV-SEC-043 / INV-SEC-039: submitted credentials are probed only for a
// tenant-wide administrator or a platform administrator; a half-supplied pair is
// invalid and is never completed from the platform credential (INV-SEC-044).
import {
  hasTenantAdminRole,
  type TenantRoleRow,
} from "../_shared/connection-test-tenant-admin.ts";

export type WhatsAppRoleRow = TenantRoleRow;

export function canProbeTenantWhatsApp(
  roles: WhatsAppRoleRow[] | null | undefined,
): boolean {
  return hasTenantAdminRole(roles);
}

export type WhatsAppProbeCredentials =
  | { kind: "submitted"; accessToken: string; phoneNumberId: string }
  | { kind: "platform"; accessToken: string; phoneNumberId: string }
  | { kind: "invalid" }
  | { kind: "unconfigured" };

const PHONE_NUMBER_ID = /^\d+$/;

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
    // INV-SEC-044: a Graph phone-number id is all digits. Anything else
    // (".", "..", "1/x", "?q") could steer the URL path, so refuse it.
    if (!PHONE_NUMBER_ID.test(submittedPhone)) return { kind: "invalid" };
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

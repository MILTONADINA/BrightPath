export interface GroupSchoolResult {
  school_name: string;
  school_id?: string;
  invitation_created: boolean;
  principal_invited: boolean;
  error?: string;
}

interface GroupProvisioningInput {
  requestedSchoolCount: number;
  results: GroupSchoolResult[];
}

export interface SchoolProvisioningIdentity {
  name: string;
  countryCode: string;
  region: string;
  institutionLevel: string;
}

export interface GroupProvisioningOutcome {
  complete: boolean;
  success: boolean;
}

/**
 * Stable UUID for one logical school within a group. Supplying this as the
 * organization primary key turns concurrent/retried inserts into a recoverable
 * duplicate instead of creating another school.
 */
export async function deriveSchoolProvisioningId(
  tenantId: string,
  parentOrganizationId: string,
  school: SchoolProvisioningIdentity,
): Promise<string> {
  const normalize = (value: string) =>
    value.trim().toLocaleLowerCase("en").replace(/\s+/g, " ");
  const input = [
    tenantId,
    parentOrganizationId,
    normalize(school.name),
    normalize(school.countryCode),
    normalize(school.region),
    normalize(school.institutionLevel),
  ].join(":");
  const digest = new Uint8Array(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input)),
  );
  const bytes = digest.slice(0, 16);
  bytes[6] = (bytes[6] & 0x0f) | 0x50;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0"))
    .join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${
    hex.slice(16, 20)
  }-${hex.slice(20)}`;
}

/** Empty and partial result sets must never exploit Array.every's vacuous true. */
export function evaluateGroupProvisioning(
  input: GroupProvisioningInput,
): GroupProvisioningOutcome {
  const complete = input.requestedSchoolCount > 0 &&
    input.results.length === input.requestedSchoolCount &&
    input.results.every((result) =>
      Boolean(
        result.school_id &&
          result.invitation_created &&
          result.principal_invited,
      )
    );
  return { complete, success: complete };
}

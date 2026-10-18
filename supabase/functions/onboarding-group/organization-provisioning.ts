// deno-lint-ignore no-explicit-any
type OrganizationDb = { from(table: string): any };

export interface GroupOrganizationInput {
  name?: string;
  billing_email?: string;
  billing_phone?: string;
  currency?: string;
  region?: string;
  operation_id?: string;
}

interface GroupOrganizationContext {
  tenantId: string;
  userId: string;
}

export interface ProvisionedGroupOrganization {
  id: string;
  replayed: boolean;
}

function normalize(value: string | undefined): string {
  return (value ?? "").trim().replace(/\s+/g, " ");
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return Array.from(
    new Uint8Array(digest),
    (byte) => byte.toString(16).padStart(2, "0"),
  ).join("");
}

function uuidFromDigest(digestHex: string): string {
  const bytes = Uint8Array.from(
    digestHex.slice(0, 32).match(/.{2}/g) ?? [],
    (part) => Number.parseInt(part, 16),
  );
  bytes[6] = (bytes[6] & 0x0f) | 0x50;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0"))
    .join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${
    hex.slice(16, 20)
  }-${hex.slice(20)}`;
}

export function groupOrganizationOperationId(
  explicitOperationId: string | undefined,
  userId: string,
): string {
  const explicit = explicitOperationId?.trim();
  if (explicit && explicit.length <= 200) return explicit;
  if (explicit && explicit.length > 200) {
    throw new Error("operation_id must be at most 200 characters");
  }
  // Compatibility for the current onboarding page: one stable operation per
  // authenticated owner. Future/reusable clients can send explicit IDs to
  // intentionally create more than one organization with identical details.
  return `group-onboarding:${userId}`;
}

export async function deriveGroupOrganizationId(
  tenantId: string,
  operationId: string,
): Promise<string> {
  return uuidFromDigest(
    await sha256Hex(`group-organization\0${tenantId}\0${operationId}`),
  );
}

async function payloadFingerprint(
  input: GroupOrganizationInput,
): Promise<string> {
  return await sha256Hex(JSON.stringify({
    name: normalize(input.name).toLocaleLowerCase("en"),
    billing_email: normalize(input.billing_email).toLocaleLowerCase("en"),
    billing_phone: normalize(input.billing_phone),
    currency: normalize(input.currency || "KES").toUpperCase(),
    region: normalize(input.region).toLocaleLowerCase("en"),
  }));
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object" && "message" in error) {
    return String((error as { message: unknown }).message);
  }
  return String(error);
}

/**
 * Insert one logical onboarding organization and recover the exact committed
 * row when an insert response or the whole HTTP response is lost.
 */
export async function provisionGroupOrganization(
  db: OrganizationDb,
  context: GroupOrganizationContext,
  input: GroupOrganizationInput,
): Promise<ProvisionedGroupOrganization> {
  const operationId = groupOrganizationOperationId(
    input.operation_id,
    context.userId,
  );
  const organizationId = await deriveGroupOrganizationId(
    context.tenantId,
    operationId,
  );
  const fingerprint = await payloadFingerprint(input);
  const settings = {
    country_code: "KE",
    currency: normalize(input.currency || "KES").toUpperCase(),
    region: normalize(input.region) || null,
    billing_email: normalize(input.billing_email).toLocaleLowerCase("en") ||
      null,
    billing_phone: normalize(input.billing_phone) || null,
    onboarding_operation_id: operationId,
    onboarding_payload_sha256: fingerprint,
  };
  const { data: inserted, error: insertError } = await db
    .from("organizations")
    .insert({
      id: organizationId,
      tenant_id: context.tenantId,
      name: normalize(input.name) || "My Organization",
      type: "group",
      settings,
    })
    .select("id")
    .single();
  if (!insertError && inserted?.id === organizationId) {
    return { id: organizationId, replayed: false };
  }

  // Any insert error can represent a committed write whose response was lost.
  // Recover only this tenant/type/id AND the exact operation payload; a reused
  // key with changed details is a conflict, never an implicit overwrite.
  const { data: recovered, error: recoveryError } = await db
    .from("organizations")
    .select("id, tenant_id, type, settings")
    .eq("id", organizationId)
    .eq("tenant_id", context.tenantId)
    .eq("type", "group")
    .maybeSingle();
  const recoveredSettings = recovered?.settings &&
      typeof recovered.settings === "object"
    ? recovered.settings as Record<string, unknown>
    : null;
  if (
    recoveryError || !recovered ||
    recoveredSettings?.onboarding_operation_id !== operationId ||
    recoveredSettings?.onboarding_payload_sha256 !== fingerprint
  ) {
    throw new Error(
      `Failed to create organization: ${
        recoveryError
          ? errorMessage(recoveryError)
          : insertError
          ? errorMessage(insertError)
          : "insert returned no organization"
      }`,
    );
  }
  return { id: organizationId, replayed: true };
}

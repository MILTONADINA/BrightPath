// deno-lint-ignore no-explicit-any
type CleanupAuditDb = { from(table: string): any };

export interface CleanupAuditResources {
  userId: string;
  tenantId: string;
  student?: boolean;
  staff?: boolean;
  guardian?: boolean;
  publicUser?: boolean;
  role?: boolean;
  profile?: boolean;
}

export class ProvisioningCleanupAuditError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProvisioningCleanupAuditError";
  }
}

async function cleanupAuditId(
  tenantId: string,
  userId: string,
): Promise<string> {
  const digest = new Uint8Array(
    await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(`provisioning-cleanup\0${tenantId}\0${userId}`),
    ),
  ).slice(0, 16);
  digest[6] = (digest[6] & 0x0f) | 0x50;
  digest[8] = (digest[8] & 0x3f) | 0x80;
  const hex = Array.from(digest, (byte) => byte.toString(16).padStart(2, "0"))
    .join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${
    hex.slice(16, 20)
  }-${hex.slice(20)}`;
}

function selectedResources(resources: CleanupAuditResources): string[] {
  return [
    ["student", resources.student],
    ["staff", resources.staff],
    ["guardian", resources.guardian],
    ["public_user", resources.publicUser],
    ["role", resources.role],
    ["profile", resources.profile],
  ].filter((entry) => entry[1]).map((entry) => String(entry[0]));
}

/** Persist repair work before any irreversible compensation begins. */
export async function beginProvisioningCleanup(
  db: CleanupAuditDb,
  resources: CleanupAuditResources,
  nowMs = Date.now(),
): Promise<string> {
  const id = await cleanupAuditId(resources.tenantId, resources.userId);
  const { data, error } = await db
    .from("security_audit_events")
    .insert({
      id,
      tenant_id: resources.tenantId,
      event_type: "provisioning_cleanup_required",
      severity: "high",
      description:
        "Provisioned account cleanup requires completion or reconciliation",
      metadata: {
        auth_user_id: resources.userId,
        resources: selectedResources(resources),
      },
      resolved: false,
      created_at: new Date(nowMs).toISOString(),
      updated_at: new Date(nowMs).toISOString(),
    })
    .select("id")
    .single();
  if (!error && data?.id === id) return id;

  // A duplicate or lost insert response is safe only when this exact tenant's
  // unresolved cleanup record exists.
  const { data: recovered, error: recoveryError } = await db
    .from("security_audit_events")
    .select("id")
    .eq("id", id)
    .eq("tenant_id", resources.tenantId)
    .eq("event_type", "provisioning_cleanup_required")
    .eq("resolved", false)
    .maybeSingle();
  if (recoveryError || !recovered) {
    throw new ProvisioningCleanupAuditError(
      "Provisioning cleanup could not be durably recorded",
    );
  }
  return id;
}

/** Resolve the work item only after auth and every selected tenant row clean. */
export async function completeProvisioningCleanup(
  db: CleanupAuditDb,
  auditId: string,
  tenantId: string,
  nowMs = Date.now(),
): Promise<void> {
  const { data, error } = await db
    .from("security_audit_events")
    .update({
      resolved: true,
      resolved_at: new Date(nowMs).toISOString(),
      updated_at: new Date(nowMs).toISOString(),
    })
    .eq("id", auditId)
    .eq("tenant_id", tenantId)
    .eq("resolved", false)
    .select("id");
  if (error || !data || data.length !== 1) {
    throw new ProvisioningCleanupAuditError(
      "Provisioning cleanup audit could not be resolved",
    );
  }
}

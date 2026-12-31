/**
 * Feature 41 FR-010.b: the tenant and school an invitation is for. They come only
 * as navigation state from the provisioning result that created them, never from
 * the address or a typed field. The server re-checks the operator's authority and
 * that the school belongs to the tenant.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface AdministratorInvitationTarget {
  tenantId: string;
  schoolId: string;
}

export function invitationTargetOf(state: unknown): AdministratorInvitationTarget | null {
  const { tenantId, schoolId } = (state ?? {}) as Partial<Record<keyof AdministratorInvitationTarget, unknown>>;
  return typeof tenantId === 'string' && UUID.test(tenantId) && typeof schoolId === 'string' && UUID.test(schoolId)
    ? { tenantId, schoolId }
    : null;
}

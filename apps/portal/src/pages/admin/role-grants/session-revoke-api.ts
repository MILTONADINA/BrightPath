/**
 * BP-SESSION-REVOKE-001 scope (b) client: presentation gate and the call to
 * POST /security/sessions/:userId/revoke-all (security-write.controller.ts).
 */
import type { CapabilityProjection } from '@/components/navigation/capability-projection/capabilityProjection.types';
import { isProjectionStale } from '@/components/navigation/capability-projection/capabilityProjectionStore';
import { backendApi } from '@/lib/api/backend-api-client';
import { isSchoolAdministrator } from './grant-access';

export const SESSION_REVOKE_OPERATION = 'BP-SESSION-REVOKE-001';

export function sessionRevokeAdmitted(roles: readonly { role: string }[], projection: CapabilityProjection): boolean {
  return isSchoolAdministrator(roles) && projection.status === 'ready'
    && !isProjectionStale(projection, Date.now()) && projection.admitted.has(SESSION_REVOKE_OPERATION);
}

/** The server's revoked-session count, from the bare or enveloped body; null when absent. */
export function revokedCount(body: unknown): number | null {
  const record = body as { count?: unknown; data?: { count?: unknown } } | null;
  const count = record?.data?.count ?? record?.count;
  return typeof count === 'number' && Number.isInteger(count) && count >= 0 ? count : null;
}

export async function revokeAllSessionsOf(userId: string): Promise<number | null> {
  const { data } = await backendApi.post(`/security/sessions/${encodeURIComponent(userId)}/revoke-all`);
  return revokedCount(data);
}

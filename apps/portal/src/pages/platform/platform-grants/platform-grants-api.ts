import type { CapabilityProjection } from '@/components/navigation/capability-projection/capabilityProjection.types';
import { isProjectionStale } from '@/components/navigation/capability-projection/capabilityProjectionStore';
import { backendApi } from '@/lib/api/backend-api-client';
import { ISSUE_OPERATION, REVOKE_OPERATION } from '@/pages/admin/role-grants/grant-access';
import type { GrantView } from '@/pages/admin/role-grants/grants-api';

export const PLATFORM_GRANTS_PATH = '/platform-admin/platform-grants';

/** Local projection of PlatformGrantIssueDto / RoleGrantRevokeDto (role-grants.dto.ts). */
export type PlatformGrantRequest =
  | { kind: 'issue'; body: { intent_id: string; principal_id: string; reason?: string } }
  | { kind: 'revoke'; id: string; body: { intent_id: string; reason?: string } };

export function isPlatformOperator(roles: readonly { role: string }[]): boolean {
  return roles.some(({ role }) => ['platform_admin', 'platform_operator'].includes(role));
}

/** Presentation gate: a platform operator whose fresh projection admits the operation. */
export function platformGrantAdmission(roles: readonly { role: string }[], projection: CapabilityProjection) {
  const ready = isPlatformOperator(roles) && projection.status === 'ready' && !isProjectionStale(projection, Date.now());
  return {
    issue: ready && projection.status === 'ready' && projection.admitted.has(ISSUE_OPERATION),
    revoke: ready && projection.status === 'ready' && projection.admitted.has(REVOKE_OPERATION),
  };
}

export async function sendPlatformGrantRequest(request: PlatformGrantRequest): Promise<GrantView> {
  const url = request.kind === 'issue' ? '/access/role-grants/platform'
    : `/access/role-grants/platform/${encodeURIComponent(request.id)}/revocations`;
  const { data } = await backendApi.post<GrantView>(url, request.body, {
    headers: { 'Idempotency-Key': request.body.intent_id },
  });
  return data;
}

import type { CapabilityProjection } from '@/components/navigation/capability-projection/capabilityProjection.types';
import { backendApi } from '@/lib/api/backend-api-client';
import { ISSUE_OPERATION, REVOKE_OPERATION, projectionAdmits } from '@/pages/admin/role-grants/grant-access';
import type { GrantView } from '@/pages/admin/role-grants/grants-api';

export const PLATFORM_GRANTS_PATH = '/platform-admin/platform-grants';

/** Local projection of PlatformGrantIssueDto / RoleGrantRevokeDto (role-grants.dto.ts). */
export type PlatformGrantRequest =
  | { kind: 'issue'; body: { intent_id: string; principal_id: string; reason?: string } }
  | { kind: 'revoke'; id: string; body: { intent_id: string; reason?: string } };

/**
 * OWNER-GRANT-001 / feature-30 FR-001: the live projection is the only
 * presentation input. A platform label grants nothing, and the platform
 * operator's own grant is the only thing that admits these operations; the
 * backend authorizes every call.
 */
export function platformGrantAdmission(projection: CapabilityProjection) {
  return {
    issue: projectionAdmits(projection, ISSUE_OPERATION),
    revoke: projectionAdmits(projection, REVOKE_OPERATION),
  };
}

/** PlatformOperatorCandidatesResponseDto (platform-operator-candidates.dto.ts). */
export interface PlatformOperatorCandidates {
  items: Array<{ id: string; display_name: string | null }>;
  next_cursor: string | null;
}

export async function listPlatformOperatorCandidates(cursor: string | null): Promise<PlatformOperatorCandidates> {
  const { data } = await backendApi.get<PlatformOperatorCandidates>('/access/role-grants/platform/candidates', {
    params: { limit: 100, ...(cursor ? { cursor } : {}) },
  });
  return data;
}

export async function sendPlatformGrantRequest(request: PlatformGrantRequest): Promise<GrantView> {
  const url = request.kind === 'issue' ? '/access/role-grants/platform'
    : `/access/role-grants/platform/${encodeURIComponent(request.id)}/revocations`;
  const { data } = await backendApi.post<GrantView>(url, request.body, {
    headers: { 'Idempotency-Key': request.body.intent_id },
  });
  return data;
}

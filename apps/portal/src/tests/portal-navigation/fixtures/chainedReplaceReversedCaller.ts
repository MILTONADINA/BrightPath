/**
 * Planted caller for chainedReplace.test.ts: the same two `.replace` calls in the other
 * order (the path parameter first, then the `/api/v1` strip).
 */
import { API_OPERATIONS } from '@brightpath/shared/api';
import { backendApi } from '@/lib/api/backendApi';

export default function chainedReplaceReversedCaller(tenantId: string, body: unknown) {
  const path = API_OPERATIONS.PlatformAdministratorInvitationsController_issue.path
    .replace('{tenantId}', encodeURIComponent(tenantId))
    .replace(/^\/api\/v1/, '');
  return backendApi.post(path, body);
}

/**
 * Planted caller for chainedReplace.test.ts: the path shape of the operator invitation
 * call (the `/api/v1` strip, then a filled path parameter), so the scanner is proven on it.
 */
import { API_OPERATIONS } from '@brightpath/shared/api';
import { backendApi } from '@/lib/api/backendApi';

/** The generated operation's path, relative to the client's /api/v1 base. */
function issuePath(tenantId: string): string {
  return API_OPERATIONS.PlatformAdministratorInvitationsController_issue.path
    .replace(/^\/api\/v1/, '')
    .replace('{tenantId}', encodeURIComponent(tenantId));
}

export default function chainedReplaceCaller(tenantId: string, body: unknown) {
  return backendApi.post(issuePath(tenantId), body);
}

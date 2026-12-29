/** Operator-only invitation contract: platform-administrator-invitation.dto.ts.
 * No tenant/role/ceiling in the body. The backend validates the target leaf.
 */
import { API_OPERATIONS } from '@brightpath/shared/api';
import { backendApi } from '@/lib/api/backendApi';
import { withStepUp } from '@/lib/web-session/step-up-broker';
import type { BffElevationBinding } from '@/lib/web-session/bff-elevation';
import type { IdentityInvitationIssued } from './identity-api-types';

export interface AdministratorInvitationBody {
  intent_id: string;
  leaf_school_id: string;
  contact_email: string;
}

/** Matches invitation-elevation.helper.ts exactly, including JSON field order. */
export async function administratorInvitationBinding(
  tenantId: string, body: AdministratorInvitationBody,
): Promise<BffElevationBinding> {
  const operation = 'identity.platform_administrator.invitation_issue';
  const digest = async (value: unknown) => {
    const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(value)));
    return `sha256:${Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('')}`;
  };
  return {
    idempotencyKey: await digest([operation, body.intent_id]),
    evidenceDigest: await digest({ operation, tenant_id: tenantId,
      intent_id: body.intent_id, leaf_school_id: body.leaf_school_id, contact_email: body.contact_email }),
  };
}

/** The generated operation's path, relative to the client's /api/v1 base. */
function issuePath(tenantId: string): string {
  return API_OPERATIONS.PlatformAdministratorInvitationsController_issue.path
    .replace(/^\/api\/v1/, '')
    .replace('{tenantId}', encodeURIComponent(tenantId));
}

export async function issueAdministratorInvitation(
  tenantId: string, body: AdministratorInvitationBody,
): Promise<IdentityInvitationIssued> {
  const headers = { 'Idempotency-Key': body.intent_id, 'X-Request-Id': crypto.randomUUID() };
  const binding = await administratorInvitationBinding(tenantId, body);
  const response = await withStepUp('PLATFORM_ROLE_GRANT', () => {
    // Recheck after a potentially long step-up; never queue an offline write.
    if (!navigator.onLine) throw new Error('Network Error');
    return backendApi.post<IdentityInvitationIssued>(issuePath(tenantId), body, { headers });
  }, binding);
  return response.data;
}

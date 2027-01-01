import { requestGrantPrincipalId } from '../common/request-identity';
import { requireTenantId } from '../common/require-tenant-id';

export type LinkRequest = Parameters<typeof requestGrantPrincipalId>[0] & {
  user?: { tenant_id?: string | null; sessionId?: string | null };
};

/** The caller: an impersonated session is refused. */
export function caller(req: LinkRequest) {
  const actorId = requestGrantPrincipalId(req);
  return {
    tenantId: requireTenantId(req.user?.tenant_id),
    actorId,
    sessionId: req.user?.sessionId ?? null,
  };
}

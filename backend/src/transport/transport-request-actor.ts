import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import type { TransportContext } from './transport-core.helper';

/**
 * The acting user and tenant of a transport request, both from the verified
 * session and failing closed when either is missing. Services never look the
 * tenant up themselves and the client never supplies either value.
 */
export const transportActorOf = (req: {
  user?: { sub?: string | null; tenant_id?: string | null };
}): TransportContext => ({
  tenantId: requireTenantId(req.user?.tenant_id),
  userId: requireActorId(req.user?.sub),
});

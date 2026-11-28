import type { RoleScopedRequest } from '../../auth/roles.guard';
import { requireActorId } from '../../common/require-actor-id';
import { requireTenantId } from '../../common/require-tenant-id';
import type { AnnouncementActor } from './announcement-versions.service';

/** The announcement actor of AnnouncementVersionsController, moved unchanged. */
export function actorOf(req: RoleScopedRequest): AnnouncementActor {
  return {
    id: requireActorId(req.user?.sub ?? req.user?.userId),
    tenantId: requireTenantId(req.user?.tenant_id),
    roles: req.userRoles ?? [],
    roleRows: req.authorizedRoleRows ?? [],
  };
}

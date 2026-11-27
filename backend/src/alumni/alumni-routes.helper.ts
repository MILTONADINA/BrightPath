import type { AlumniService } from './alumni.service';
import type { AlumniListQueryDto } from './dto/alumni-list-query.dto';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { alumniRouteScopeArgs } from './alumni-route-scope.helper';
import { requireTenantId } from '../common/require-tenant-id';
import { admitLegacyAlumniListQuery } from './alumni-legacy-directory.helper';

/** Body of AlumniController.findAllAlumni, kept out of the capped controller. */

export function findAllAlumniRoute(
  alumniService: AlumniService,
  req: RoleScopedRequest,
  query: AlumniListQueryDto,
) {
    const admitted = admitLegacyAlumniListQuery(query);
    const tenantId = requireTenantId(req.user?.tenant_id);
    return alumniService
      .findAllAlumni(tenantId, admitted, ...alumniRouteScopeArgs(req))
      .then((result) => ({
        success: true,
        data: result.data,
        meta: result.meta,
      }));
}

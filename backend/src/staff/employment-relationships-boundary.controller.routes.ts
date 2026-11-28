import type { RoleScopedRequest } from '../auth/roles.guard';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import { NO_STAFF_ORGANIZATION_SCOPE } from './staff-organization-scope.helper';
import { EmploymentRelationshipsReadService } from './employment-relationships-read.service';
import { EmploymentRelationshipsExitService } from './employment-relationships-exit.service';
import { EmploymentRelationshipsLinkageService } from './employment-relationships-linkage.service';
import * as dtos from './dto/employment-relationships.dto';

/** Handler bodies of EmploymentRelationshipsBoundaryController, moved unchanged apart from the receiver. */
export function readPartition(
  reads: EmploymentRelationshipsReadService,
  params: dtos.EmploymentRelationshipsPartitionParamsDto,
  query: dtos.EmploymentRelationshipsPartitionQueryDto,
  req: RoleScopedRequest,
) {
  return reads.readPartition(
    requireTenantId(req.user?.tenant_id),
    req.organizationScope ?? NO_STAFF_ORGANIZATION_SCOPE,
    params.id,
    params.partition,
    query.purpose,
    requireActorId(req.user?.sub),
  );
}

export function scheduleExit(
  exits: EmploymentRelationshipsExitService,
  id: string,
  dto: dtos.EmploymentRelationshipsExitDto,
  req: RoleScopedRequest,
) {
  return exits.schedule(
    requireTenantId(req.user?.tenant_id),
    req.organizationScope ?? NO_STAFF_ORGANIZATION_SCOPE,
    id,
    dto,
    requireActorId(req.user?.sub),
  );
}

export function cancelExit(
  exits: EmploymentRelationshipsExitService,
  id: string,
  dto: dtos.EmploymentRelationshipsCancelExitDto,
  req: RoleScopedRequest,
) {
  return exits.cancel(
    requireTenantId(req.user?.tenant_id),
    req.organizationScope ?? NO_STAFF_ORGANIZATION_SCOPE,
    id,
    dto,
    requireActorId(req.user?.sub),
  );
}

export function recordLinkage(
  linkages: EmploymentRelationshipsLinkageService,
  dto: dtos.EmploymentRelationshipsLinkageDto,
  req: RoleScopedRequest,
) {
  return linkages.record(
    requireTenantId(req.user?.tenant_id),
    req.organizationScope ?? NO_STAFF_ORGANIZATION_SCOPE,
    dto,
    requireActorId(req.user?.sub),
  );
}

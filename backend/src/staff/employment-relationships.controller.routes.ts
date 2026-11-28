import type { RoleScopedRequest } from '../auth/roles.guard';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import { NO_STAFF_ORGANIZATION_SCOPE } from './staff-organization-scope.helper';
import { EmploymentRelationshipsTermsService } from './employment-relationships-terms.service';
import { EmploymentRelationshipsReadService } from './employment-relationships-read.service';
import * as dtos from './dto/employment-relationships.dto';

/** Handler bodies of EmploymentRelationshipsController, moved unchanged apart from the receiver. */
export function create(
  terms: EmploymentRelationshipsTermsService,
  dto: dtos.EmploymentRelationshipsCreateDto,
  req: RoleScopedRequest,
) {
  return terms.create(
    requireTenantId(req.user?.tenant_id),
    req.organizationScope ?? NO_STAFF_ORGANIZATION_SCOPE,
    dto,
    requireActorId(req.user?.sub),
  );
}

export function addVersion(
  terms: EmploymentRelationshipsTermsService,
  id: string,
  dto: dtos.EmploymentRelationshipsVersionDto,
  req: RoleScopedRequest,
) {
  return terms.addVersion(
    requireTenantId(req.user?.tenant_id),
    req.organizationScope ?? NO_STAFF_ORGANIZATION_SCOPE,
    id,
    dto,
    requireActorId(req.user?.sub),
  );
}

export function list(
  reads: EmploymentRelationshipsReadService,
  query: dtos.EmploymentRelationshipsListQueryDto,
  req: RoleScopedRequest,
) {
  return reads.list(
    requireTenantId(req.user?.tenant_id),
    req.organizationScope ?? NO_STAFF_ORGANIZATION_SCOPE,
    query,
    (req.authorizedRoles ?? []) as string[],
  );
}

export function findOne(
  reads: EmploymentRelationshipsReadService,
  id: string,
  req: RoleScopedRequest,
) {
  return reads.findOne(
    requireTenantId(req.user?.tenant_id),
    req.organizationScope ?? NO_STAFF_ORGANIZATION_SCOPE,
    id,
    (req.authorizedRoles ?? []) as string[],
  );
}

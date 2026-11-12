import { Body, Controller, Get, Post, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CrossTenantResourceTarget } from '../auth/cross-tenant-resource-target.decorator';
import { normalizeRole } from '../auth/app-roles';
import { requireActorId } from '../common/require-actor-id';
import { TENANT_ISOLATION_READ_THROTTLE } from '../common/tenant-isolation-throttle';
import {
  AuditSearchSnapshotService,
  type BoundAuditSearchCaller,
} from './audit-search-snapshot.service';
import {
  TenantIsolationAuditSearchQueryDto,
  TenantIsolationAuditSearchResponseDto,
  TenantIsolationAuditSnapshotCreateDto,
  TenantIsolationAuditSnapshotDto,
} from './dto/tenant-isolation-audit-search.dto';

/**
 * Feature 37 FR-001 / FR-002 / FR-008 / FR-009 (BP-AUDIT-SEARCH-001,
 * BP-PAGE-COMPLETENESS-001). Platform operator: control-plane facts only
 * (LB-06-F09, O-37-1). School administrator: own tenant and school only.
 * No payload is ever returned; scope is enforced by the service predicate.
 */
@ApiTags('Audit')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden (no scope detail)' })
@Controller('audit/search')
@UseGuards(SupabaseGuard, RolesGuard)
export class AuditSearchSnapshotController {
  constructor(private readonly snapshots: AuditSearchSnapshotService) {}

  @Get()
  @Throttle(TENANT_ISOLATION_READ_THROTTLE)
  @Roles(UserRole.PLATFORM_ADMIN, UserRole.ADMIN, UserRole.SCHOOL_ADMIN)
  @CrossTenantResourceTarget({ query: ['tenant_id'] })
  @ApiOperation({
    summary:
      'Search authorized audit facts: LIVE_KEYSET pages, or SNAPSHOT pages with snapshot_id',
  })
  @ApiOkResponse({ type: TenantIsolationAuditSearchResponseDto })
  @ApiBadRequestResponse({
    description: 'Invalid filter, or PAGE.CURSOR.INVALID for a cursor bound elsewhere',
  })
  @ApiNotFoundResponse({ description: 'Snapshot not found' })
  @ApiConflictResponse({
    description:
      'PAGE.SNAPSHOT.EXPIRED (create a new snapshot and restart) or AUDIT.INTEGRITY.TAMPERED',
  })
  search(
    @Query() query: TenantIsolationAuditSearchQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.snapshots.page(callerOf(req), query);
  }

  @Post('snapshots')
  @Throttle(TENANT_ISOLATION_READ_THROTTLE)
  @Roles(UserRole.PLATFORM_ADMIN, UserRole.ADMIN, UserRole.SCHOOL_ADMIN)
  @CrossTenantResourceTarget({ body: ['tenant_id'] })
  @ApiOperation({
    summary:
      'Create a snapshot bound to the caller, scope, filters, order and a 15-minute expiry',
  })
  @ApiCreatedResponse({ type: TenantIsolationAuditSnapshotDto })
  @ApiConflictResponse({
    description: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
  })
  createSnapshot(
    @Body() body: TenantIsolationAuditSnapshotCreateDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.snapshots.createSnapshot(callerOf(req), body);
  }
}

/**
 * Same global-operator test as audit.controller.ts and roles.guard.ts: a
 * platform_admin row with no organization and no JWT tenant.
 */
function callerOf(req: RoleScopedRequest): BoundAuditSearchCaller {
  const operator =
    !req.user?.tenant_id &&
    (req.authorizedRoleRows ?? []).some(
      (row) =>
        normalizeRole(row.role) === UserRole.PLATFORM_ADMIN &&
        row.organization_id == null,
    );
  return {
    principalId: requireActorId(req.user?.sub),
    tenantId: req.user?.tenant_id ?? null,
    operator,
    organizationIds: req.organizationScope?.organizationIds ?? [],
  };
}

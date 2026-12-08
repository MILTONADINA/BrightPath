import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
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
import { SchoolCapability } from '../auth/role-grants/school-capability.guard';
import { CrossTenantResourceTarget } from '../auth/cross-tenant-resource-target.decorator';
import { requireActorId } from '../common/require-actor-id';
import { TENANT_ISOLATION_READ_THROTTLE } from '../common/tenant-isolation-throttle';
import {
  AUDIT_SEARCH_CAPABILITY,
  AuditSearchAuthorityGuard,
  type AuditSearchAuthorityRequest,
} from './audit-search-authority.guard';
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
@UseGuards(SupabaseGuard, AuditSearchAuthorityGuard)
export class AuditSearchSnapshotController {
  constructor(private readonly snapshots: AuditSearchSnapshotService) {}

  @Get()
  @Throttle(TENANT_ISOLATION_READ_THROTTLE)
  @SchoolCapability(AUDIT_SEARCH_CAPABILITY)
  @CrossTenantResourceTarget({ query: ['tenant_id'] })
  @ApiOperation({
    summary:
      'Search authorized audit facts: LIVE_KEYSET pages, or SNAPSHOT pages with snapshot_id',
  })
  @ApiOkResponse({ type: TenantIsolationAuditSearchResponseDto })
  @ApiBadRequestResponse({
    description:
      'Invalid filter, or PAGE.CURSOR.INVALID (400) for a tampered, expired, unsigned or wrong-endpoint/filter/caller/tenant/school/mode/snapshot continuation',
  })
  @ApiNotFoundResponse({ description: 'Snapshot not found' })
  @ApiConflictResponse({
    description:
      'PAGE.SNAPSHOT.EXPIRED (create a new snapshot and restart) or AUDIT.INTEGRITY.TAMPERED',
  })
  search(
    @Query() query: TenantIsolationAuditSearchQueryDto,
    @Req() req: AuditSearchAuthorityRequest,
  ) {
    return this.snapshots.page(callerOf(req), query);
  }

  @Post('snapshots')
  @Throttle(TENANT_ISOLATION_READ_THROTTLE)
  @SchoolCapability(AUDIT_SEARCH_CAPABILITY)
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
    @Req() req: AuditSearchAuthorityRequest,
  ) {
    return this.snapshots.createSnapshot(callerOf(req), body);
  }
}

/**
 * The lane comes from AuditSearchAuthorityGuard (grant store): the operator
 * lane only for a tenantless principal with a live PLATFORM operator grant;
 * otherwise the granted schools of the caller's tenant.
 */
function callerOf(req: AuditSearchAuthorityRequest): BoundAuditSearchCaller {
  return {
    principalId: requireActorId(req.user?.sub),
    tenantId: req.user?.tenant_id ?? null,
    operator: req.auditSearchOperator === true,
    organizationIds: req.organizationScope?.organizationIds ?? [],
  };
}

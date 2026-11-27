import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../../auth/roles.guard';
import { Roles, UserRole } from '../../auth/roles.decorator';
import { CrossTenantResourceTarget } from '../../auth/cross-tenant-resource-target.decorator';
import { normalizeRole } from '../../auth/app-roles';
import { requireActorId } from '../../common/require-actor-id';
import { AuditEventsService } from './audit-events.service';
import { AuditIntegrityService } from './audit-integrity.service';
import {
  DurableProcessAuditEventsQueryDto,
  DurableProcessAuditIntegrityQueryDto,
} from './dto/durable-process-audit-query.dto';
import {
  DurableProcessAuditEventsPageDto,
  DurableProcessAuditIntegrityResultDto,
} from './dto/durable-process-audit-response.dto';

/** Same global-operator test as roles.guard.ts and AuditController.search. */
function isGlobalOperator(req: RoleScopedRequest): boolean {
  return (
    !req.user?.tenant_id &&
    (req.authorizedRoleRows ?? []).some(
      (row) =>
        normalizeRole(row.role) === UserRole.PLATFORM_ADMIN &&
        row.organization_id == null,
    )
  );
}

/**
 * Feature 15 audit-fact reads (FR-002, US-15.1). Both routes are
 * capability-gated with deny-by-default grants (OWNER-GRANT-001), so they
 * answer 403 AUDIT.CAPABILITY.DENIED until the owner grants a capability.
 */
@ApiTags('Audit')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description:
    'AUDIT.CAPABILITY.DENIED: capability not granted or school outside scope',
})
@Controller()
@UseGuards(SupabaseGuard, RolesGuard)
export class AuditIntegrityController {
  constructor(
    private readonly events: AuditEventsService,
    private readonly integrity: AuditIntegrityService,
  ) {}

  @Get('audit/events')
  @Roles(UserRole.PLATFORM_ADMIN, UserRole.ADMIN, UserRole.SCHOOL_ADMIN)
  @CrossTenantResourceTarget({ query: ['tenant_id'] })
  @ApiOperation({
    summary:
      'Search audit facts (metadata only). The search is itself recorded as an access-audit fact.',
  })
  @ApiOkResponse({
    description:
      'Keyset page of audit facts; meta.next_cursor is null on the last page.',
    type: DurableProcessAuditEventsPageDto,
  })
  @ApiBadRequestResponse({
    description:
      'AUDIT.SEARCH.SCOPE_REQUIRED (tenant_id or organization_id missing) or AUDIT.SEARCH.CURSOR_INVALID',
  })
  search(
    @Query() query: DurableProcessAuditEventsQueryDto,
    @Req() req: RoleScopedRequest,
  ): Promise<DurableProcessAuditEventsPageDto> {
    return this.events.search(
      {
        principalId: requireActorId(req.user?.sub),
        tenantId: req.user?.tenant_id ?? null,
        operator: isGlobalOperator(req),
        roleRows: req.authorizedRoleRows ?? [],
        organizationIds: req.organizationScope?.organizationIds ?? [],
      },
      query,
    );
  }

  @Get('platform/audit/integrity')
  @Roles(UserRole.PLATFORM_ADMIN)
  @CrossTenantResourceTarget({ query: ['tenant_id'] })
  @ApiOperation({
    summary:
      'Verify one tenant audit chain over a sequence range (operator capability audit.integrity.verify)',
  })
  @ApiOkResponse({
    description:
      'verified=false carries the first divergence (kind and sequence).',
    type: DurableProcessAuditIntegrityResultDto,
  })
  @ApiBadRequestResponse({
    description:
      'AUDIT.INTEGRITY.RANGE_INVALID: descending range, over 50000 facts, or half a checkpoint',
  })
  verify(
    @Query() query: DurableProcessAuditIntegrityQueryDto,
    @Req() req: RoleScopedRequest,
  ): Promise<DurableProcessAuditIntegrityResultDto> {
    return this.integrity.verify(
      {
        principalId: requireActorId(req.user?.sub),
        operator: isGlobalOperator(req),
        roleRows: req.authorizedRoleRows ?? [],
      },
      query,
    );
  }
}

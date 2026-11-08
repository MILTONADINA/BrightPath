import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiOkResponse,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { AuditService } from './audit.service';
import { AuditSearchService } from './audit-search.service';
import { CreateAuditLogDto } from './dto/create-audit-log.dto';
import { AuditSearchQueryDto } from './dto/audit-search-query.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { normalizeRole } from '../auth/app-roles';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';

/**
 * Write endpoint for client-recorded audit entries (e.g. "void invoice",
 * "suspend school" performed from the admin portal). Reads of audit logs live
 * in SettingsAdminController / SecurityController. tenant_id and user_id are
 * always taken from the authenticated caller's JWT, never the request body.
 */
@ApiTags('Audit')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('audit-logs')
@UseGuards(SupabaseGuard, RolesGuard)
export class AuditController {
  constructor(
    private readonly auditService: AuditService,
    private readonly auditSearch: AuditSearchService,
  ) {}

  @Post()
  @Roles(
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.OWNER,
    UserRole.ORG_ADMIN,
    UserRole.PLATFORM_ADMIN,
  )
  @ApiOperation({ summary: 'Record an audit-log entry for the current tenant' })
  async create(@Body() dto: CreateAuditLogDto, @Req() req: Request) {
    const caller = req.user as { sub?: string; tenant_id?: string } | undefined;
    return this.auditService.record({
      tenantId: requireTenantId(caller?.tenant_id),
      userId: requireActorId(caller?.sub),
      action: dto.action,
      resourceType: dto.entity_type,
      resourceId: dto.entity_id,
      changes: dto.metadata,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
  }

  /**
   * Search audit facts. Platform operator: control-plane facts only, across
   * tenants (LB-06-F09). School administrator: their tenant and school only.
   * The route roles admit nobody else; the service enforces the scope.
   */
  @Get()
  @Roles(UserRole.PLATFORM_ADMIN, UserRole.ADMIN, UserRole.SCHOOL_ADMIN)
  @ApiOperation({
    summary:
      'Search audit facts: operator sees control-plane facts; school administrator sees their school',
  })
  @ApiOkResponse({
    description:
      'Keyset page of audit metadata (no payload). meta.nextCursor is null on the last page.',
  })
  async search(
    @Query() query: AuditSearchQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    const operator = (req.authorizedRoleRows ?? []).some(
      (row) => normalizeRole(row.role) === UserRole.PLATFORM_ADMIN,
    );
    return this.auditSearch.search(
      {
        tenantId: req.user?.tenant_id ?? null,
        operator,
        organizationIds: req.organizationScope?.organizationIds ?? [],
      },
      query,
    );
  }
}

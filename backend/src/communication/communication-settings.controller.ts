import { Controller, Get, Post, Body, Req, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Request } from 'express';
import { CommunicationSettingsService } from './communication-settings.service';
import { CommunicationRolePermissionsService } from './communication-role-permissions.service';
import { UpdateCommunicationSettingsDto } from './dto/comm-settings.dto';
import { UpsertRolePermissionDto } from './dto/comm-role-permission.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AuditService } from '../audit/audit.service';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import {
  COMM_ADMIN_ROLES,
  commTenantOrThrow,
  auditComm,
} from './comm-admin.access';

type CommunicationSettingsRequest = Request & RoleScopedRequest;

@ApiTags('Communication')
@ApiBearerAuth('supabase-jwt')
@Controller('communication')
@UseGuards(SupabaseGuard, RolesGuard)
export class CommunicationSettingsController {
  constructor(
    private readonly settings: CommunicationSettingsService,
    private readonly permissions: CommunicationRolePermissionsService,
    private readonly auditService: AuditService,
  ) {}

  @Get('settings')
  @Roles(...COMM_ADMIN_ROLES)
  @ApiOperation({ summary: 'Get aggregated communication settings' })
  getSettings(@Req() req: CommunicationSettingsRequest) {
    assertTenantWideOrganizationScope(
      req.organizationScope,
      'Tenant-wide authority is required to administer communication settings',
    );
    return this.settings.getSettings(commTenantOrThrow(req));
  }

  // Non-sensitive tenant metadata used to scope the communication UI — any
  // authenticated tenant member may read it (tenant derived from their JWT).
  @Get('tenant/institution-level')
  @SkipRoles()
  @ApiOperation({ summary: "The tenant's institution level" })
  getInstitutionLevel(@Req() req: Request) {
    return this.settings.getInstitutionLevel(commTenantOrThrow(req));
  }

  @Post('settings')
  @Roles(...COMM_ADMIN_ROLES)
  @ApiOperation({ summary: 'Update communication settings (partial)' })
  saveSettings(
    @Body() dto: UpdateCommunicationSettingsDto,
    @Req() req: CommunicationSettingsRequest,
  ) {
    assertTenantWideOrganizationScope(
      req.organizationScope,
      'Tenant-wide authority is required to administer communication settings',
    );
    const tenantId = commTenantOrThrow(req);
    auditComm(
      this.auditService,
      req,
      'UPDATE',
      'CommunicationSettings',
      'save',
    );
    return this.settings.saveSettings(tenantId, dto);
  }

  @Get('permissions')
  @Roles(...COMM_ADMIN_ROLES)
  @ApiOperation({ summary: 'List per-role communication permissions' })
  listPermissions(@Req() req: CommunicationSettingsRequest) {
    assertTenantWideOrganizationScope(
      req.organizationScope,
      'Tenant-wide authority is required to administer communication permissions',
    );
    return this.permissions.list(commTenantOrThrow(req));
  }

  @Post('permissions')
  @Roles(...COMM_ADMIN_ROLES)
  @ApiOperation({ summary: 'Upsert a per-(role, channel) permission' })
  upsertPermission(
    @Body() dto: UpsertRolePermissionDto,
    @Req() req: CommunicationSettingsRequest,
  ) {
    assertTenantWideOrganizationScope(
      req.organizationScope,
      'Tenant-wide authority is required to administer communication permissions',
    );
    const tenantId = commTenantOrThrow(req);
    auditComm(
      this.auditService,
      req,
      'UPDATE',
      'CommunicationPermission',
      'upsert',
    );
    return this.permissions.upsert(tenantId, dto);
  }
}

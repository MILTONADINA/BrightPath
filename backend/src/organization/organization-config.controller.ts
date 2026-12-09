import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  NotFoundException,
  Req,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { OrganizationConfigService } from './organization-config.service';
import { OrganizationConfigWriteService } from './organization-config-write.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthUser } from '../auth/authenticated-request.interface';
import { SaveTenantConfigDto } from './dto/save-tenant-config.dto';
import { OrganizationTenantRootGuard } from './organization-tenant-root.guard';

const SCHOOL_COUNT_READ_ROLES = [
  UserRole.OWNER,
  UserRole.ORG_ADMIN,
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
] as const;

@ApiTags('Organization')
@ApiBearerAuth('supabase-jwt')
@Controller('organization')
@UseGuards(SupabaseGuard, RolesGuard)
export class OrganizationConfigController {
  constructor(
    private readonly configService: OrganizationConfigService,
    private readonly configWriteService: OrganizationConfigWriteService,
  ) {}

  @SkipRoles()
  @Get('tier/details')
  @ApiOperation({
    summary: "Get the caller tenant's subscription tier details",
  })
  @ApiResponse({
    status: 200,
    description: 'Tier details returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getTierDetails(@CurrentUser() user: AuthUser) {
    return this.configWriteService.getTierDetails(user.sub, user.tenant_id);
  }

  // INV-TENANCY-013: school administration only, confined to the schools of
  // the route-authorizing role rows (a school-A grant never lists school B).
  @Roles(...SCHOOL_COUNT_READ_ROLES)
  @Get('schools-with-counts')
  @ApiOperation({
    summary: 'List caller-tenant schools with student/staff counts',
  })
  @ApiResponse({
    status: 200,
    description: 'Schools with counts returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getSchoolsWithCounts(
    @CurrentUser() user: AuthUser,
    @Req() req: RoleScopedRequest,
  ) {
    return this.configService.getSchoolsWithCounts(
      user.sub,
      user.tenant_id,
      req.organizationScope,
    );
  }

  @SkipRoles()
  @Get('country-preset')
  @ApiOperation({ summary: 'Get the caller tenant country preset id' })
  @ApiResponse({
    status: 200,
    description: 'Country preset id returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getCountryPreset(@CurrentUser() user: AuthUser) {
    return this.configService.getCountryPreset(user.sub, user.tenant_id);
  }

  @SkipRoles()
  @Get(':tenantId/config')
  @ApiOperation({ summary: 'Get the tenant config envelope' })
  @ApiResponse({
    status: 200,
    description: 'Tenant config returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getTenantConfig(
    @CurrentUser() user: AuthUser,
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
  ) {
    return this.configService.getTenantConfig(
      user.sub,
      tenantId,
      user.tenant_id,
    );
  }

  // R121: tenant-wide config WRITE must be admin-gated (the @SkipRoles GET reads
  // below are self-scoped + defensible; a low-priv member must not clobber the
  // school-wide config). Mirrors the org/settings write siblings.
  @UseGuards(OrganizationTenantRootGuard)
  @Roles(UserRole.ADMIN, UserRole.OWNER, UserRole.PRINCIPAL, UserRole.ORG_ADMIN)
  @Post(':tenantId/config')
  @ApiOperation({ summary: 'Persist the tenant config envelope' })
  @ApiResponse({ status: 201, description: 'Tenant config saved successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 404,
    description: 'Tenant not found / not the caller tenant',
  })
  async saveTenantConfig(
    @CurrentUser() user: AuthUser,
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() dto: SaveTenantConfigDto,
  ) {
    const saved = await this.configWriteService.saveTenantConfig(
      user.sub,
      tenantId,
      dto.config,
      user.tenant_id,
    );
    if (!saved) {
      throw new NotFoundException('Tenant config not found');
    }
    return saved;
  }
}

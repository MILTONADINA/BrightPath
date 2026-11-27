import { Controller, Get, UseGuards, Req, Query } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { StaffHodService } from './staff-hod.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { type RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  HodAssignmentsQueryDto,
  EligibleHodQueryDto,
  DepartmentPresetsQueryDto,
} from './dto/hod-query.dto';
import { NO_STAFF_ORGANIZATION_SCOPE } from './staff-organization-scope.helper';

@ApiTags('Staff')
@ApiBearerAuth('supabase-jwt')
@Controller('staff')
@UseGuards(SupabaseGuard, RolesGuard)
export class StaffHodController {
  constructor(private readonly hod: StaffHodService) {}

  private tenant(req: RoleScopedRequest): Promise<string> {
    return this.hod.resolveTenantId(req.user?.tenant_id, req.user?.sub);
  }

  @Get('hod-assignments')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.DEPUTY_PRINCIPAL)
  @ApiOperation({ summary: 'List HOD assignments for the tenant' })
  @ApiResponse({ status: 200, description: 'List of HOD assignments returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async listAssignments(
    @Req() req: RoleScopedRequest,
    @Query() query: HodAssignmentsQueryDto = {},
  ) {
    return this.hod.listAssignments(
      await this.tenant(req),
      query,
      req.organizationScope ?? NO_STAFF_ORGANIZATION_SCOPE,
    );
  }

  @Get('hod-assignments/orphaned-count')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.DEPUTY_PRINCIPAL)
  @ApiOperation({
    summary: 'Count HOD assignments with a missing staff profile',
  })
  @ApiResponse({ status: 200, description: 'Orphaned-count returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async orphanedCount(@Req() req: RoleScopedRequest) {
    return this.hod.orphanedCount(
      await this.tenant(req),
      req.organizationScope ?? NO_STAFF_ORGANIZATION_SCOPE,
    );
  }

  @Get('eligible-hod')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.DEPUTY_PRINCIPAL)
  @ApiOperation({ summary: 'List staff eligible to be HOD' })
  @ApiResponse({ status: 200, description: 'List of eligible staff returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async eligibleHod(
    @Req() req: RoleScopedRequest,
    @Query() query: EligibleHodQueryDto,
  ) {
    return this.hod.eligibleHod(
      await this.tenant(req),
      query.schoolId,
      req.organizationScope ?? NO_STAFF_ORGANIZATION_SCOPE,
    );
  }

  @Get('department-presets')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.DEPUTY_PRINCIPAL)
  @ApiOperation({ summary: 'Department presets for an institution level' })
  @ApiResponse({
    status: 200,
    description: 'List of department presets returned',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  departmentPresets(@Query() query: DepartmentPresetsQueryDto) {
    return this.hod.departmentPresets(query.level);
  }

  @Get('institution-level')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.DEPUTY_PRINCIPAL)
  @ApiOperation({ summary: "Resolve the tenant's institution level" })
  @ApiResponse({ status: 200, description: 'Institution level returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async institutionLevel(@Req() req: RoleScopedRequest) {
    return this.hod.institutionLevel(
      await this.tenant(req),
      req.organizationScope ?? NO_STAFF_ORGANIZATION_SCOPE,
    );
  }
}

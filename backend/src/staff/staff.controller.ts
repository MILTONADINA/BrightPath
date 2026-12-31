import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Req,
  Query,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { StaffService } from './staff.service';
import { StaffCoreCrudService } from './staff-core-crud.service';
import * as Contract from './staff-mutation-contract.helper';
import { EmploymentRelationshipsStaffExitQueryDto } from './staff-mutation-contract.helper';
import type * as StaffRes from './dto/staff-mutation-response.dto';
import { staffExitArguments } from './staff-offboarding.helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { type RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AdmitsBySchoolGrant } from '../auth/role-grants/school-grant-route';
import { CreateStaffDto } from './dto/create-staff.dto';
import { UpdateStaffDto } from './dto/update-staff.dto';
import { StaffQueryDto, StaffStatsQueryDto } from './dto/staff-query.dto';
import { NO_STAFF_ORGANIZATION_SCOPE } from './staff-organization-scope.helper';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import { HrPrototypeContained } from './hr-prototype-containment.guard';

@ApiTags('Staff')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('staff')
@UseGuards(SupabaseGuard, RolesGuard)
export class StaffController {
  constructor(
    private readonly staffService: StaffService,
    private readonly crudService: StaffCoreCrudService,
  ) {}

  @Post()
  @Roles(UserRole.ADMIN)
  @AdmitsBySchoolGrant('BP-INVITATION-ISSUE-001', 'organizationId')
  @Contract.ApiStaffCreatedContract()
  async create(
    @Body() data: CreateStaffDto,
    @Req() req: RoleScopedRequest,
  ): Promise<StaffRes.StaffHireRecordResponseDto> {
    const created = await this.staffService.create(
      data,
      requireActorId(req.user?.sub),
      req.user?.tenant_id,
      Contract.staffMutationIntent(req),
      ...Contract.staffGrantArguments(req),
    );
    return Contract.withNoAccessGranted(created, data.role);
  }

  @Get('stats')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.DEPUTY_PRINCIPAL)
  @ApiOperation({ summary: 'Get staff statistics' })
  @ApiResponse({ status: 200, description: 'Staff statistics returned' })
  async getStats(
    @Req() req: RoleScopedRequest,
    @Query() query: StaffStatsQueryDto = {},
  ) {
    return this.staffService.getStats(
      requireTenantId(req.user?.tenant_id),
      query.organizationId,
      query.organizationId ? requireActorId(req.user?.sub) : undefined,
      req.organizationScope ?? NO_STAFF_ORGANIZATION_SCOPE,
    );
  }

  @Get()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.DEPUTY_PRINCIPAL)
  @ApiOperation({ summary: 'List all staff members with optional filters' })
  @ApiResponse({ status: 200, description: 'Paginated list of staff members' })
  findAll(@Req() req: RoleScopedRequest, @Query() query: StaffQueryDto) {
    return this.staffService.findAll({
      search: query.search,
      tenantId: requireTenantId(req.user?.tenant_id),
      page: query.page ?? 1,
      limit: query.limit ?? 25,
      organizationScope: req.organizationScope ?? NO_STAFF_ORGANIZATION_SCOPE,
      isTeachingStaff:
        query.isTeachingStaff === 'true'
          ? true
          : query.isTeachingStaff === 'false'
            ? false
            : undefined,
    });
  }

  @Get(':id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.DEPUTY_PRINCIPAL)
  @ApiOperation({ summary: 'Get a staff member by ID' })
  @ApiResponse({ status: 200, description: 'Staff member details returned' })
  @ApiResponse({ status: 404, description: 'Staff member not found' })
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.staffService.findOne(
      id,
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_STAFF_ORGANIZATION_SCOPE,
    );
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.DEPUTY_PRINCIPAL)
  @Contract.ApiStaffUpdateOkContract()
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateStaffDto,
    @Req() req: RoleScopedRequest,
  ): Promise<StaffRes.StaffUpdatedRecordResponseDto> {
    return this.staffService.update(
      id,
      requireTenantId(req.user?.tenant_id),
      data,
      req.organizationScope ?? NO_STAFF_ORGANIZATION_SCOPE,
      requireActorId(req.user?.sub),
    );
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  @HrPrototypeContained('staff.record.remove')
  @Contract.ApiStaffExitOkContract()
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() exit: EmploymentRelationshipsStaffExitQueryDto,
    @Req() req: RoleScopedRequest,
  ): Promise<Contract.EmploymentRelationshipsStaffExitResponseDto> {
    return this.crudService.remove(id, ...staffExitArguments(req, exit));
  }
}

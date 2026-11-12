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
import { SupabaseGuard } from '../auth/supabase.guard';
import { type RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CreateStaffDto } from './dto/create-staff.dto';
import { UpdateStaffDto } from './dto/update-staff.dto';
import { StaffOffboardingResultDto } from './dto/staff-offboarding-result.dto';
import { StaffQueryDto, StaffStatsQueryDto } from './dto/staff-query.dto';
import { NO_STAFF_ORGANIZATION_SCOPE } from './staff-organization-scope.helper';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

@ApiTags('Staff')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('staff')
@UseGuards(SupabaseGuard, RolesGuard)
export class StaffController {
  constructor(private readonly staffService: StaffService) {}

  @Post()
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Create a new staff member' })
  @ApiResponse({ status: 400, description: 'Invalid input data' })
  create(@Body() data: CreateStaffDto, @Req() req: RoleScopedRequest) {
    return this.staffService.create(
      data,
      requireActorId(req.user?.sub),
      req.user?.tenant_id,
      String(
        req.headers?.['idempotency-key'] ??
          req.headers?.['x-idempotency-key'] ??
          '',
      ),
    );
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
  @ApiOperation({ summary: 'Update a staff member' })
  @ApiResponse({
    status: 200,
    description: 'Staff member updated successfully',
  })
  @ApiResponse({ status: 400, description: 'Invalid input data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Staff member not found' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateStaffDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.staffService.update(
      id,
      requireTenantId(req.user?.tenant_id),
      data,
      req.organizationScope ?? NO_STAFF_ORGANIZATION_SCOPE,
    );
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete a staff member' })
  @ApiResponse({ status: 200, type: StaffOffboardingResultDto })
  @ApiResponse({ status: 404, description: 'Staff member not found' })
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.staffService.remove(
      id,
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
    );
  }
}

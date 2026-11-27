import { Controller, Get, Query, UseGuards, Req } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { UniversityService } from './university.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { UniversityPageQueryDto } from './dto/university-page.dto';
import { requireTenantId } from '../common/require-tenant-id';

const CHAIR_ROLES = [
  UserRole.ADMIN,
  UserRole.VICE_CHANCELLOR,
  UserRole.DEAN,
  UserRole.ASSOCIATE_DEAN,
  UserRole.DEPARTMENT_CHAIR,
  UserRole.PROGRAM_COORDINATOR,
] as const;

@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('university')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityChairController {
  constructor(private readonly universityService: UniversityService) {}

  @Get('chair/stats')
  @Roles(...CHAIR_ROLES)
  @ApiOperation({ summary: 'Get department chair dashboard statistics' })
  @ApiResponse({
    status: 200,
    description: 'Dept chair stats returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getDeptChairStats(@Req() req: AuthenticatedRequest) {
    return this.universityService.getDeptChairStats(
      requireTenantId(req.user.tenant_id),
      req.user.sub,
      req.userRoles ?? [],
    );
  }

  @Get('chair/courses')
  @Roles(...CHAIR_ROLES)
  @ApiOperation({ summary: 'Get department courses' })
  @ApiResponse({
    status: 200,
    description: 'Department courses returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getDeptCourses(@Req() req: AuthenticatedRequest) {
    return this.universityService.getDeptCourses(
      requireTenantId(req.user.tenant_id),
      req.user.sub,
      req.userRoles ?? [],
    );
  }

  @Get('chair/staff')
  @Roles(...CHAIR_ROLES)
  @ApiOperation({ summary: 'Get department staff' })
  @ApiResponse({
    status: 200,
    description: 'Department staff returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getDeptStaff(@Req() req: AuthenticatedRequest) {
    return this.universityService.getDeptStaff(
      requireTenantId(req.user.tenant_id),
      req.user.sub,
      req.userRoles ?? [],
    );
  }

  @Get('chair/courses/page')
  @Roles(...CHAIR_ROLES)
  @ApiOperation({ summary: 'Get a keyset page of department courses' })
  getDeptCoursesPage(
    @Req() req: AuthenticatedRequest,
    @Query() query: UniversityPageQueryDto,
  ) {
    return this.universityService.getDeptCoursesPage(
      requireTenantId(req.user.tenant_id),
      req.user.sub,
      req.userRoles ?? [],
      query,
    );
  }

  @Get('chair/staff/page')
  @Roles(...CHAIR_ROLES)
  @ApiOperation({ summary: 'Get a keyset page of department staff' })
  getDeptStaffPage(
    @Req() req: AuthenticatedRequest,
    @Query() query: UniversityPageQueryDto,
  ) {
    return this.universityService.getDeptStaffPage(
      requireTenantId(req.user.tenant_id),
      req.user.sub,
      req.userRoles ?? [],
      query,
    );
  }
}

import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { HodAnalyticsService } from './hod-analytics.service';
import { HodDepartmentStaffService } from './hod-department-staff.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';

const READ_ROLES = [UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD] as const;

/** HOD department analytics, courses, and staff-detail reads. */
@ApiTags('HOD')
@ApiBearerAuth('supabase-jwt')
@Controller('hod')
@UseGuards(SupabaseGuard, RolesGuard)
export class HodAnalyticsController {
  constructor(
    private readonly analytics: HodAnalyticsService,
    private readonly staff: HodDepartmentStaffService,
  ) {}

  @Get('department/:id/courses')
  @Roles(...READ_ROLES)
  @ApiOperation({ summary: 'Detailed courses (subjects) for a department' })
  @ApiParam({ name: 'id', format: 'uuid' })
  coursesDetailed(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.analytics.coursesDetailed(
      req.user.sub,
      id,
      req.userRoles,
      req.authorizedRoleRows ?? [],
    );
  }

  @Get('department/:id/courses/list')
  @Roles(...READ_ROLES)
  @ApiOperation({ summary: 'Minimal course (subject) list for analytics' })
  @ApiParam({ name: 'id', format: 'uuid' })
  coursesList(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.analytics.coursesList(
      req.user.sub,
      id,
      req.userRoles,
      req.authorizedRoleRows ?? [],
    );
  }

  @Get('department/:id/analytics/coverage')
  @Roles(...READ_ROLES)
  @ApiOperation({ summary: 'Assessment coverage per department subject' })
  @ApiParam({ name: 'id', format: 'uuid' })
  coverage(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.analytics.coverage(
      req.user.sub,
      id,
      req.userRoles,
      req.authorizedRoleRows ?? [],
    );
  }

  @Get('department/:id/staff/assignments')
  @Roles(...READ_ROLES)
  @ApiOperation({
    summary: 'Department staff joined to the courses they teach',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  staffAssignments(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.staff.assignments(
      req.user.sub,
      id,
      req.userRoles,
      req.authorizedRoleRows ?? [],
    );
  }

  @Get('department/:id/staff/delegation-options')
  @Roles(...READ_ROLES)
  @ApiOperation({ summary: 'Delegate-candidate staff for a department' })
  @ApiParam({ name: 'id', format: 'uuid' })
  delegationOptions(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.staff.delegationOptions(
      req.user.sub,
      id,
      req.userRoles,
      req.authorizedRoleRows ?? [],
    );
  }

  @Get('department/:id/staff/members')
  @Roles(...READ_ROLES)
  @ApiOperation({ summary: 'Richer staff profile cards for a department' })
  @ApiParam({ name: 'id', format: 'uuid' })
  staffMembers(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.staff.members(
      req.user.sub,
      id,
      req.userRoles,
      req.authorizedRoleRows ?? [],
    );
  }
}

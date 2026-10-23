import {
  Controller,
  Get,
  Post,
  UseGuards,
  Query,
  Body,
  Request,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { TeacherService } from './teacher.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { CreateHomeworkDto } from './dto/create-homework.dto';
import { requireTenantId } from '../common/require-tenant-id';

/**
 * TeacherHomeworkController — coursework/work-output routes.
 *
 * Assignments listing, recent assignments, recent submissions, and
 * homework read+create. Split out of TeacherController (teacher.controller.ts)
 * which retains the dashboard-core group (profile, timetable, stats, term).
 */
@ApiTags('Teacher')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('teacher')
@UseGuards(SupabaseGuard, RolesGuard)
export class TeacherHomeworkController {
  constructor(private readonly teacherService: TeacherService) {}

  @Get('assignments')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'List teacher assignments' })
  @ApiResponse({
    status: 200,
    description: 'List of assignments created by the teacher',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getTeacherAssignments(@Request() req: RoleScopedRequest) {
    const tenantId = requireTenantId(req.tenantId);
    return this.teacherService.getTeacherAssignments(req.user.sub, tenantId);
  }

  @Get('assignments/recent')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'List recent assignments' })
  @ApiResponse({
    status: 200,
    description: 'Recent assignments for the teacher',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getRecentAssignments(
    @Request() req: RoleScopedRequest,
    @Query('limit') limit?: number,
  ) {
    const tenantId = requireTenantId(req.tenantId);
    return this.teacherService.getRecentAssignments(
      req.user.sub,
      tenantId,
      limit ? Number(limit) : 5,
    );
  }

  @Get('submissions/recent')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'List recent student submissions' })
  @ApiResponse({
    status: 200,
    description: 'Recent submissions for the teacher',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getRecentSubmissions(
    @Request() req: RoleScopedRequest,
    @Query('limit') limit?: number,
  ) {
    const tenantId = requireTenantId(req.tenantId);
    return this.teacherService.getRecentSubmissions(
      req.user.sub,
      tenantId,
      limit ? Number(limit) : 10,
    );
  }

  @Get('homework')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'List homework assignments' })
  @ApiResponse({ status: 200, description: 'List of homework items' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getHomework(
    @Request() req: RoleScopedRequest,
    @Query('classId') classId?: string,
  ) {
    const tenantId = requireTenantId(req.tenantId);
    return this.teacherService.getHomework(req.user.sub, tenantId, classId);
  }

  @Post('homework')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Create a homework assignment' })
  @ApiResponse({ status: 201, description: 'Homework created' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async createHomework(
    @Request() req: RoleScopedRequest,
    @Body() dto: CreateHomeworkDto,
  ) {
    const tenantId = requireTenantId(req.tenantId);
    return this.teacherService.createHomework({
      ...dto,
      created_by: req.user.sub,
      tenant_id: tenantId,
      roles: req.authorizedRoles ?? [],
    });
  }
}

import {
  Controller,
  Get,
  Post,
  UseGuards,
  Request,
  Body,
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
import { GetParentsByIdsDto } from './dto/get-parents-by-ids.dto';
import { teacherCallerFromRequest } from './teacher-caller';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

@ApiTags('Teacher')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('teacher')
@UseGuards(SupabaseGuard, RolesGuard)
export class TeacherAnalyticsController {
  constructor(private readonly teacherService: TeacherService) {}

  @Get('analytics/classes')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Get class-level analytics for the teacher' })
  @ApiResponse({ status: 200, description: 'Class analytics data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getAnalyticsClasses(@Request() req: RoleScopedRequest) {
    const tenantId = requireTenantId(req.tenantId);
    return this.teacherService.getAnalyticsClasses(
      requireActorId(req.user?.sub),
      tenantId,
      teacherCallerFromRequest(req),
    );
  }

  @Get('analytics/performance')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Get student performance analytics' })
  @ApiResponse({ status: 200, description: 'Performance analytics data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getAnalyticsPerformance(@Request() req: RoleScopedRequest) {
    const tenantId = requireTenantId(req.tenantId);
    return this.teacherService.getAnalyticsPerformance(
      requireActorId(req.user?.sub),
      tenantId,
      teacherCallerFromRequest(req),
    );
  }
  @Get('analytics/assignment-stats')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Get assignment completion statistics' })
  @ApiResponse({ status: 200, description: 'Assignment statistics' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getAssignmentStats(@Request() req: RoleScopedRequest) {
    const tenantId = requireTenantId(req.tenantId);
    const actorId = requireActorId(req.user?.sub);
    return this.teacherService.getAssignmentStats(actorId, tenantId);
  }

  @Get('parents')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'List all parents across teacher classes' })
  @ApiResponse({ status: 200, description: 'List of parents' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getAllParents(@Request() req: RoleScopedRequest) {
    const tenantId = requireTenantId(req.tenantId);
    return this.teacherService.getAllParents(
      requireActorId(req.user?.sub),
      tenantId,
      teacherCallerFromRequest(req),
    );
  }

  @Post('parents/by-ids')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Get parents by a list of IDs' })
  @ApiResponse({ status: 200, description: 'List of matching parents' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getParentsByIds(
    @Request() req: RoleScopedRequest,
    @Body() dto: GetParentsByIdsDto,
  ) {
    const tenantId = requireTenantId(req.tenantId);
    return this.teacherService.getParentsByIds(
      dto.ids,
      requireActorId(req.user?.sub),
      tenantId,
      teacherCallerFromRequest(req),
    );
  }

  @Get('students')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'List students across teacher classes' })
  @ApiResponse({
    status: 200,
    description: "List of students in the teacher's classes",
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getTeacherStudents(@Request() req: RoleScopedRequest) {
    const tenantId = requireTenantId(req.tenantId);
    return this.teacherService.getTeacherStudents(
      requireActorId(req.user?.sub),
      tenantId,
      teacherCallerFromRequest(req),
    );
  }

  @Get('lms/stats')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Get teacher LMS statistics' })
  @ApiResponse({
    status: 200,
    description: 'LMS usage statistics for the teacher',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getLMSStats(@Request() req: RoleScopedRequest) {
    const tenantId = requireTenantId(req.tenantId);
    const actorId = requireActorId(req.user?.sub);
    return this.teacherService.getLMSStats(actorId, tenantId);
  }

  @Get('materials')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'List teacher teaching materials' })
  @ApiResponse({ status: 200, description: 'List of teaching materials' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getTeacherMaterials(@Request() req: RoleScopedRequest) {
    const actorId = requireActorId(req.user?.sub);
    return this.teacherService.getTeacherMaterials(actorId);
  }
}

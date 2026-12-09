import {
  Controller,
  Get,
  UseGuards,
  Param,
  Request,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { TeacherService } from './teacher.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { teacherCallerFromRequest } from './teacher-caller';
import { requireTenantId } from '../common/require-tenant-id';

@ApiTags('Teacher')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('teacher')
@UseGuards(SupabaseGuard, RolesGuard)
export class TeacherClassesController {
  constructor(private readonly teacherService: TeacherService) {}

  @Get('classes')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'List teacher classes' })
  @ApiResponse({
    status: 200,
    description: 'List of classes assigned to the teacher',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getTeacherClasses(@Request() req: RoleScopedRequest) {
    const tenantId = requireTenantId(req.tenantId);
    return this.teacherService.getTeacherClasses(
      req.user.sub,
      tenantId,
      teacherCallerFromRequest(req),
    );
  }

  @Get('my-classes')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'List classes assigned to the current teacher' })
  @ApiResponse({
    status: 200,
    description: 'List of teacher classes with details',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getMyClasses(@Request() req: RoleScopedRequest) {
    const tenantId = requireTenantId(req.tenantId);
    return this.teacherService.getMyClasses(
      req.user.sub,
      tenantId,
      teacherCallerFromRequest(req),
    );
  }

  @Get('classes/:classId/enrollments')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'List student enrollments for a class' })
  @ApiParam({ name: 'classId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'List of enrolled students' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getClassEnrollments(
    @Request() req: RoleScopedRequest,
    @Param('classId', ParseUUIDPipe) classId: string,
  ) {
    // SECURITY: service gates non-admin teachers to their OWN classes (IDOR).
    return this.teacherService.getClassEnrollments(
      classId,
      requireTenantId(req.tenantId),
      teacherCallerFromRequest(req),
    );
  }

  @Get('classes/:classId/roster')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Get class student roster' })
  @ApiParam({ name: 'classId', format: 'uuid' })
  @ApiResponse({
    status: 200,
    description: 'Class roster with student details',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Class not found' })
  async getClassRoster(
    @Request() req: RoleScopedRequest,
    @Param('classId', ParseUUIDPipe) classId: string,
  ) {
    // SECURITY: service gates non-admin teachers to their OWN classes (IDOR).
    return this.teacherService.getClassRoster(
      classId,
      requireTenantId(req.tenantId),
      teacherCallerFromRequest(req),
    );
  }

  @Get('classes/:classId/count')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Get student count for a class' })
  @ApiParam({ name: 'classId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Student count' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getClassStudentCount(
    @Request() req: RoleScopedRequest,
    @Param('classId', ParseUUIDPipe) classId: string,
  ) {
    // SECURITY: service gates non-admin teachers to their OWN classes (IDOR).
    const count = await this.teacherService.getClassStudentCount(
      classId,
      requireTenantId(req.tenantId),
      teacherCallerFromRequest(req),
    );
    return { count };
  }

  @Get('classes/:classId/parents')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'List parents for a class' })
  @ApiParam({ name: 'classId', format: 'uuid' })
  @ApiResponse({
    status: 200,
    description: 'List of parents with students in the class',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getClassParents(
    @Request() req: RoleScopedRequest,
    @Param('classId', ParseUUIDPipe) classId: string,
  ) {
    const tenantId = requireTenantId(req.tenantId);
    // SECURITY: service gates non-admin teachers to their OWN classes (IDOR).
    return this.teacherService.getClassParents(
      classId,
      req.user.sub,
      tenantId,
      req.authorizedRoles ?? [],
    );
  }
}

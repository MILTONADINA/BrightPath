import { Controller, Get, Request, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Roles, UserRole } from '../auth/roles.decorator';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { teacherCallerFromRequest } from './teacher-caller';
import { TeacherService } from './teacher.service';
import { requireTenantId } from '../common/require-tenant-id';

@ApiTags('Teacher')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('teacher')
@UseGuards(SupabaseGuard, RolesGuard)
export class TeacherDiscoveryController {
  constructor(private readonly teacherService: TeacherService) {}

  @Get('subjects')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'List subjects taught by the teacher' })
  @ApiResponse({ status: 200, description: 'List of subjects' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getSubjects(@Request() req: RoleScopedRequest) {
    return this.teacherService.getTeacherSubjects(
      req.user.sub,
      requireTenantId(req.tenantId),
      teacherCallerFromRequest(req),
    );
  }

  @Get('courses')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'List courses taught by the teacher' })
  @ApiResponse({ status: 200, description: 'List of courses' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getCourses(@Request() req: RoleScopedRequest) {
    return this.teacherService.getTeacherCourses(
      req.user.sub,
      requireTenantId(req.tenantId),
      teacherCallerFromRequest(req),
    );
  }

  @Get('classes-subjects')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'List classes with their subjects for the teacher' })
  @ApiResponse({ status: 200, description: 'Classes and subjects mapping' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getClassesAndSubjects(@Request() req: RoleScopedRequest) {
    return this.teacherService.getClassesAndSubjects(
      req.user.sub,
      requireTenantId(req.tenantId),
      teacherCallerFromRequest(req),
    );
  }
}

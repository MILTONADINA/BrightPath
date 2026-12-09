import {
  Controller,
  Get,
  UseGuards,
  Query,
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
import { GradesOwnershipService } from '../grades/grades-ownership.service';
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
export class TeacherGradesController {
  constructor(
    private readonly teacherService: TeacherService,
    private readonly ownership: GradesOwnershipService,
  ) {}

  @Get('cats')
  @Roles(UserRole.TEACHER, UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary: 'List continuous assessment tests for a class and term',
  })
  @ApiResponse({ status: 200, description: 'List of CATs' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getCATs(
    @Request() req: RoleScopedRequest,
    @Query('classId') classId?: string,
    @Query('termId') termId?: string,
  ) {
    return this.teacherService.getCATs(
      classId,
      termId,
      requireTenantId(req.tenantId),
      teacherCallerFromRequest(req),
    );
  }

  @Get('grade-status')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Get grading status for a class subject' })
  @ApiResponse({ status: 200, description: 'Grading completion status' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description: 'Not assigned to this class/subject',
  })
  async getGradeStatus(
    @Request() req: RoleScopedRequest,
    @Query('classId') classId: string,
    @Query('subjectId') subjectId: string,
  ) {
    const tenantId = requireTenantId(req.tenantId);
    // Object-level auth (parity with getClassGrades/saveGrades): a plain teacher
    // may only read grade-status for a (class, subject) they teach; privileged
    // roles bypass inside assertCanImport.
    await this.ownership.assertCanImport(
      classId,
      subjectId,
      tenantId,
      req.user.sub,
      teacherCallerFromRequest(req).roles,
    );
    return this.teacherService.getGradeStatus(classId, subjectId, tenantId);
  }

  @Get('classes/:classId/subjects/:subjectId/grades')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Get grades for a class subject' })
  @ApiParam({ name: 'classId', format: 'uuid' })
  @ApiParam({ name: 'subjectId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Grades for the class and subject' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description: 'Not assigned to this class/subject',
  })
  @ApiResponse({ status: 404, description: 'Class or subject not found' })
  async getClassGrades(
    @Request() req: RoleScopedRequest,
    @Param('classId', ParseUUIDPipe) classId: string,
    @Param('subjectId', ParseUUIDPipe) subjectId: string,
    @Query('termId') termId?: string,
  ) {
    // SECURITY (object-level auth): the service asserts a plain teacher is
    // assigned to this (class, subject) before returning grades (cross-class
    // IDOR). Privileged roles bypass.
    return this.teacherService.getClassGrades(
      classId,
      subjectId,
      requireTenantId(req.tenantId),
      teacherCallerFromRequest(req),
      termId,
    );
  }
}

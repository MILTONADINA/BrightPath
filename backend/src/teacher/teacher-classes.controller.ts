import {
  Controller,
  Get,
  UseGuards,
  Query,
  Param,
  Request,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { TeacherService } from './teacher.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';

@ApiTags('Teacher')
@ApiBearerAuth('supabase-jwt')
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
  async getTeacherClasses(@Request() req: AuthenticatedRequest) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.getTeacherClasses(req.user.sub, tenantId);
  }

  @Get('my-classes')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'List classes assigned to the current teacher' })
  @ApiResponse({
    status: 200,
    description: 'List of teacher classes with details',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getMyClasses(@Request() req: AuthenticatedRequest) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.getMyClasses(req.user.sub, tenantId);
  }

  @Get('classes/:classId/enrollments')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'List student enrollments for a class' })
  @ApiParam({ name: 'classId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'List of enrolled students' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Class not found' })
  async getClassEnrollments(
    @Request() req: AuthenticatedRequest,
    @Param('classId') classId: string,
  ) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.getClassEnrollments(classId, tenantId);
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
    @Request() req: AuthenticatedRequest,
    @Param('classId') classId: string,
  ) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.getClassRoster(classId, tenantId);
  }

  @Get('classes/:classId/count')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Get student count for a class' })
  @ApiParam({ name: 'classId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Student count' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Class not found' })
  async getClassStudentCount(
    @Request() req: AuthenticatedRequest,
    @Param('classId') classId: string,
  ) {
    const tenantId = req.tenantId ?? '';
    const count = await this.teacherService.getClassStudentCount(
      classId,
      tenantId,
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
  @ApiResponse({ status: 404, description: 'Class not found' })
  async getClassParents(
    @Request() req: AuthenticatedRequest,
    @Param('classId') classId: string,
  ) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.getClassParents(classId, tenantId);
  }

  @Get('classes/:classId/subjects/:subjectId/grades')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Get grades for a class subject' })
  @ApiParam({ name: 'classId', format: 'uuid' })
  @ApiParam({ name: 'subjectId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Grades for the class and subject' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Class or subject not found' })
  async getClassGrades(
    @Request() req: AuthenticatedRequest,
    @Param('classId') classId: string,
    @Param('subjectId') subjectId: string,
    @Query('termId') termId?: string,
  ) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.getClassGrades(
      classId,
      subjectId,
      tenantId,
      termId,
    );
  }
}

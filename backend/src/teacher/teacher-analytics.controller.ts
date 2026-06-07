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
} from '@nestjs/swagger';
import { TeacherService } from './teacher.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { GetParentsByIdsDto } from './dto/get-parents-by-ids.dto';

@ApiTags('Teacher')
@ApiBearerAuth('supabase-jwt')
@Controller('teacher')
@UseGuards(SupabaseGuard, RolesGuard)
export class TeacherAnalyticsController {
  constructor(private readonly teacherService: TeacherService) {}

  @Get('analytics/classes')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Get class-level analytics for the teacher' })
  @ApiResponse({ status: 200, description: 'Class analytics data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getAnalyticsClasses(@Request() req: AuthenticatedRequest) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.getAnalyticsClasses(req.user.sub, tenantId);
  }

  @Get('analytics/performance')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Get student performance analytics' })
  @ApiResponse({ status: 200, description: 'Performance analytics data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getAnalyticsPerformance(@Request() req: AuthenticatedRequest) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.getAnalyticsPerformance(req.user.sub, tenantId);
  }

  @Get('analytics/assignment-stats')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Get assignment completion statistics' })
  @ApiResponse({ status: 200, description: 'Assignment statistics' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getAssignmentStats(@Request() req: AuthenticatedRequest) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.getAssignmentStats(req.user.sub, tenantId);
  }

  @Get('parents')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'List all parents across teacher classes' })
  @ApiResponse({ status: 200, description: 'List of parents' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getAllParents(@Request() req: AuthenticatedRequest) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.getAllParents(req.user.sub, tenantId);
  }

  @Post('parents/by-ids')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Get parents by a list of IDs' })
  @ApiResponse({ status: 200, description: 'List of matching parents' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getParentsByIds(
    @Request() req: AuthenticatedRequest,
    @Body() dto: GetParentsByIdsDto,
  ) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.getParentsByIds(
      dto.ids,
      req.user?.sub ?? '',
      tenantId,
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
  async getTeacherStudents(@Request() req: AuthenticatedRequest) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.getTeacherStudents(req.user.sub, tenantId);
  }

  @Get('lms/stats')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Get teacher LMS statistics' })
  @ApiResponse({
    status: 200,
    description: 'LMS usage statistics for the teacher',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getLMSStats(@Request() req: AuthenticatedRequest) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.getLMSStats(req.user.sub, tenantId);
  }

  @Get('materials')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'List teacher teaching materials' })
  @ApiResponse({ status: 200, description: 'List of teaching materials' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getTeacherMaterials(@Request() req: AuthenticatedRequest) {
    return this.teacherService.getTeacherMaterials(req.user.sub);
  }

  @Get('subjects')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'List subjects taught by the teacher' })
  @ApiResponse({ status: 200, description: 'List of subjects' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getSubjects(@Request() req: AuthenticatedRequest) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.getTeacherSubjects(req.user.sub, tenantId);
  }

  @Get('courses')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'List courses taught by the teacher' })
  @ApiResponse({ status: 200, description: 'List of courses' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getCourses(@Request() req: AuthenticatedRequest) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.getTeacherCourses(req.user.sub, tenantId);
  }

  @Get('classes-subjects')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'List classes with their subjects for the teacher' })
  @ApiResponse({ status: 200, description: 'Classes and subjects mapping' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getClassesAndSubjects(@Request() req: AuthenticatedRequest) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.getClassesAndSubjects(req.user.sub, tenantId);
  }
}

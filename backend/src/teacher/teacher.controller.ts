import {
  Controller,
  Get,
  Post,
  Delete,
  UseGuards,
  Query,
  Param,
  Body,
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
import { CreateHomeworkDto } from './dto/create-homework.dto';

/**
 * TeacherController — profile, timetable, stats, homework, assignments, term.
 *
 * Class/roster routes      → TeacherClassesController     (teacher-classes.controller.ts)
 * Assessments/grade routes → TeacherAssessmentsController (teacher-assessments.controller.ts)
 * Analytics/parents routes → TeacherAnalyticsController   (teacher-analytics.controller.ts)
 */
@ApiTags('Teacher')
@ApiBearerAuth('supabase-jwt')
@Controller('teacher')
@UseGuards(SupabaseGuard, RolesGuard)
export class TeacherController {
  constructor(private readonly teacherService: TeacherService) {}

  @Get('profile')
  @Roles(UserRole.TEACHER, UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Get teacher staff profile' })
  @ApiResponse({ status: 200, description: 'Teacher staff record' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Staff record not found' })
  async getStaffRecord(@Request() req: AuthenticatedRequest) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.getStaffRecord(req.user.sub, tenantId);
  }

  @Get('timetable')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Get teacher timetable' })
  @ApiResponse({ status: 200, description: 'Teacher timetable entries' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getTimetable(
    @Request() req: AuthenticatedRequest,
    @Query('date') date?: string,
  ) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.getTimetable(req.user.sub, tenantId, date);
  }

  @Get('stats')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Get teacher dashboard statistics' })
  @ApiResponse({ status: 200, description: 'Teacher statistics summary' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getTeacherStats(@Request() req: AuthenticatedRequest) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.getTeacherStats(req.user.sub, tenantId);
  }

  @Get('assignments')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'List teacher assignments' })
  @ApiResponse({
    status: 200,
    description: 'List of assignments created by the teacher',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getTeacherAssignments(@Request() req: AuthenticatedRequest) {
    const tenantId = req.tenantId ?? '';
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
    @Request() req: AuthenticatedRequest,
    @Query('limit') limit?: number,
  ) {
    const tenantId = req.tenantId ?? '';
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
    @Request() req: AuthenticatedRequest,
    @Query('limit') limit?: number,
  ) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.getRecentSubmissions(
      req.user.sub,
      tenantId,
      limit ? Number(limit) : 10,
    );
  }

  @Get('term')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Get current academic term' })
  @ApiResponse({ status: 200, description: 'Current term details' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getCurrentTerm(@Request() req: AuthenticatedRequest) {
    const tenantId = req.tenantId ?? '';
    const staff = await this.teacherService.getStaffRecord(
      req.user.sub,
      tenantId,
    );
    if (!staff) return null;
    return this.teacherService.getCurrentTerm(staff.tenant_id);
  }

  @Get('homework')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'List homework assignments' })
  @ApiResponse({ status: 200, description: 'List of homework items' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getHomework(
    @Request() req: AuthenticatedRequest,
    @Query('classId') classId?: string,
  ) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.getHomework(req.user.sub, tenantId, classId);
  }

  @Post('homework')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Create a homework assignment' })
  @ApiResponse({ status: 201, description: 'Homework created' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async createHomework(
    @Request() req: AuthenticatedRequest,
    @Body() dto: CreateHomeworkDto,
  ) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.createHomework({
      ...dto,
      created_by: req.user.sub,
      tenant_id: tenantId,
    });
  }
}

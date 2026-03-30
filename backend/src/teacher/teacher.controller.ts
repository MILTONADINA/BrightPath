import {
  Controller,
  Get,
  Post,
  Delete,
  UseGuards,
  Query,
  Param,
  Body,
  ParseUUIDPipe,
  Request,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam, ApiBearerAuth } from '@nestjs/swagger';
import { TeacherService } from './teacher.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { CreateHomeworkDto } from './dto/create-homework.dto';
import { CreateTeacherAssessmentDto } from './dto/create-teacher-assessment.dto';
import { SaveGradesDto } from './dto/save-grades.dto';
import { GetParentsByIdsDto } from './dto/get-parents-by-ids.dto';

@ApiTags('Teacher')
@ApiBearerAuth('supabase-jwt')
@Controller('teacher')
@UseGuards(SupabaseGuard, RolesGuard)
export class TeacherController {
  constructor(private readonly teacherService: TeacherService) {}

  @ApiOperation({ summary: 'Get teacher profile and schedule' })
  @ApiResponse({ status: 200, description: 'Get teacher profile and schedule' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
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

  @Get('classes')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'List teacher classes' })
  @ApiResponse({ status: 200, description: 'List of classes assigned to the teacher' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getTeacherClasses(@Request() req: AuthenticatedRequest) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.getTeacherClasses(req.user.sub, tenantId);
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

  @Get('lms/stats')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Get teacher LMS statistics' })
  @ApiResponse({ status: 200, description: 'LMS usage statistics for the teacher' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getLMSStats(@Request() req: AuthenticatedRequest) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.getLMSStats(req.user.sub, tenantId);
  }

  @Get('assignments')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'List teacher assignments' })
  @ApiResponse({ status: 200, description: 'List of assignments created by the teacher' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getTeacherAssignments(@Request() req: AuthenticatedRequest) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.getTeacherAssignments(req.user.sub, tenantId);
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
    return this.teacherService.getClassGrades(classId, subjectId, tenantId, termId);
  }

  @Get('materials')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'List teacher teaching materials' })
  @ApiResponse({ status: 200, description: 'List of teaching materials' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getTeacherMaterials(@Request() req: AuthenticatedRequest) {
    return this.teacherService.getTeacherMaterials(req.user.sub);
  }

  @Get('assignments/recent')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'List recent assignments' })
  @ApiResponse({ status: 200, description: 'Recent assignments for the teacher' })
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
  @ApiResponse({ status: 200, description: 'Recent submissions for the teacher' })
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
    const staff = await this.teacherService.getStaffRecord(req.user.sub, tenantId);
    if (!staff) return null;
    return this.teacherService.getCurrentTerm(staff.tenant_id);
  }

  // ============================================
  // NEW ENDPOINTS
  // ============================================

  @Get('students')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'List students across teacher classes' })
  @ApiResponse({ status: 200, description: 'List of students in the teacher\'s classes' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getTeacherStudents(@Request() req: AuthenticatedRequest) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.getTeacherStudents(req.user.sub, tenantId);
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

  @Get('my-classes')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'List classes assigned to the current teacher' })
  @ApiResponse({ status: 200, description: 'List of teacher classes with details' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getMyClasses(@Request() req: AuthenticatedRequest) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.getMyClasses(req.user.sub, tenantId);
  }

  @Get('classes/:classId/roster')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Get class student roster' })
  @ApiParam({ name: 'classId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Class roster with student details' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Class not found' })
  async getClassRoster(
    @Request() req: AuthenticatedRequest,
    @Param('classId') classId: string,
  ) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.getClassRoster(classId, tenantId);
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

  @Get('assessments')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'List teacher assessments' })
  @ApiResponse({ status: 200, description: 'List of assessments created by the teacher' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getAssessments(@Request() req: AuthenticatedRequest) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.getTeacherAssessments(req.user.sub, tenantId);
  }

  @Post('assessments')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Create an assessment' })
  @ApiResponse({ status: 201, description: 'Assessment created' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async createAssessment(
    @Request() req: AuthenticatedRequest,
    @Body() dto: CreateTeacherAssessmentDto,
  ) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.createAssessment({
      ...dto,
      tenant_id: tenantId,
    });
  }

  @Delete('assessments/:assessmentId')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete an assessment' })
  @ApiParam({ name: 'assessmentId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Assessment deleted' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Assessment not found' })
  async deleteAssessment(
    @Request() req: AuthenticatedRequest,
    @Param('assessmentId') assessmentId: string,
  ) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.deleteAssessment(assessmentId, tenantId);
  }

  @Get('assessments/:assessmentId')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Get assessment details by ID' })
  @ApiParam({ name: 'assessmentId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Assessment details' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Assessment not found' })
  async getAssessmentDetail(
    @Request() req: AuthenticatedRequest,
    @Param('assessmentId') assessmentId: string,
  ) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.getAssessmentDetail(assessmentId, tenantId);
  }

  @Get('assessments/:assessmentId/roster')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Get student roster for an assessment' })
  @ApiParam({ name: 'assessmentId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Student roster with grade entries' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Assessment not found' })
  async getAssessmentRoster(
    @Request() req: AuthenticatedRequest,
    @Param('assessmentId') assessmentId: string,
  ) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.getAssessmentRoster(assessmentId, tenantId);
  }

  @Post('assessments/:assessmentId/grades')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Save grades for an assessment' })
  @ApiParam({ name: 'assessmentId', format: 'uuid' })
  @ApiResponse({ status: 201, description: 'Grades saved' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Assessment not found' })
  async saveGrades(
    @Request() req: AuthenticatedRequest,
    @Param('assessmentId') assessmentId: string,
    @Body() dto: SaveGradesDto,
  ) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.saveGrades(assessmentId, dto.grades, req.user.sub, tenantId);
  }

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

  @Get('classes/:classId/parents')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'List parents for a class' })
  @ApiParam({ name: 'classId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'List of parents with students in the class' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Class not found' })
  async getClassParents(
    @Request() req: AuthenticatedRequest,
    @Param('classId') classId: string,
  ) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.getClassParents(classId, tenantId);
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
    return this.teacherService.getParentsByIds(dto.ids, tenantId);
  }

  @Get('term-assessments')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'List assessments for the current term' })
  @ApiResponse({ status: 200, description: 'List of term assessments' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getTermAssessments(@Request() req: AuthenticatedRequest) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.getTermAssessments(tenantId);
  }

  @Get('cats')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'List continuous assessment tests for a class and term' })
  @ApiResponse({ status: 200, description: 'List of CATs' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getCATs(
    @Request() req: AuthenticatedRequest,
    @Query('classId') classId: string,
    @Query('termId') termId: string,
  ) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.getCATs(classId, termId, tenantId);
  }

  @Get('grade-status')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Get grading status for a class subject' })
  @ApiResponse({ status: 200, description: 'Grading completion status' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getGradeStatus(
    @Request() req: AuthenticatedRequest,
    @Query('classId') classId: string,
    @Query('subjectId') subjectId: string,
  ) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.getGradeStatus(classId, subjectId, tenantId);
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
    const count = await this.teacherService.getClassStudentCount(classId, tenantId);
    return { count };
  }
}

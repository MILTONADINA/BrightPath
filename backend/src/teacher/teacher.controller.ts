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
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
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

  @Get('profile')
  @Roles(UserRole.TEACHER, UserRole.ADMIN, UserRole.PRINCIPAL)
  async getStaffRecord(@Request() req: AuthenticatedRequest) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.getStaffRecord(req.user.sub, tenantId);
  }

  @Get('classes')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  async getTeacherClasses(@Request() req: AuthenticatedRequest) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.getTeacherClasses(req.user.sub, tenantId);
  }

  @Get('timetable')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  async getTimetable(
    @Request() req: AuthenticatedRequest,
    @Query('date') date?: string,
  ) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.getTimetable(req.user.sub, tenantId, date);
  }

  @Get('stats')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  async getTeacherStats(@Request() req: AuthenticatedRequest) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.getTeacherStats(req.user.sub, tenantId);
  }

  @Get('lms/stats')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  async getLMSStats(@Request() req: AuthenticatedRequest) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.getLMSStats(req.user.sub, tenantId);
  }

  @Get('assignments')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  async getTeacherAssignments(@Request() req: AuthenticatedRequest) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.getTeacherAssignments(req.user.sub, tenantId);
  }

  @Get('classes/:classId/enrollments')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  async getClassEnrollments(
    @Request() req: AuthenticatedRequest,
    @Param('classId') classId: string,
  ) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.getClassEnrollments(classId, tenantId);
  }

  @Get('classes/:classId/subjects/:subjectId/grades')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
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
  getTeacherMaterials(@Request() req: AuthenticatedRequest) {
    return this.teacherService.getTeacherMaterials(req.user.sub);
  }

  @Get('assignments/recent')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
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
  async getTeacherStudents(@Request() req: AuthenticatedRequest) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.getTeacherStudents(req.user.sub, tenantId);
  }

  @Get('homework')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  async getHomework(
    @Request() req: AuthenticatedRequest,
    @Query('classId') classId?: string,
  ) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.getHomework(req.user.sub, tenantId, classId);
  }

  @Post('homework')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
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
  async getMyClasses(@Request() req: AuthenticatedRequest) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.getMyClasses(req.user.sub, tenantId);
  }

  @Get('classes/:classId/roster')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  async getClassRoster(
    @Request() req: AuthenticatedRequest,
    @Param('classId') classId: string,
  ) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.getClassRoster(classId, tenantId);
  }

  @Get('subjects')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  async getSubjects(@Request() req: AuthenticatedRequest) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.getTeacherSubjects(req.user.sub, tenantId);
  }

  @Get('courses')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  async getCourses(@Request() req: AuthenticatedRequest) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.getTeacherCourses(req.user.sub, tenantId);
  }

  @Get('classes-subjects')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  async getClassesAndSubjects(@Request() req: AuthenticatedRequest) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.getClassesAndSubjects(req.user.sub, tenantId);
  }

  @Get('assessments')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  async getAssessments(@Request() req: AuthenticatedRequest) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.getTeacherAssessments(req.user.sub, tenantId);
  }

  @Post('assessments')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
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
  async deleteAssessment(
    @Request() req: AuthenticatedRequest,
    @Param('assessmentId') assessmentId: string,
  ) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.deleteAssessment(assessmentId, tenantId);
  }

  @Get('assessments/:assessmentId')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  async getAssessmentDetail(
    @Request() req: AuthenticatedRequest,
    @Param('assessmentId') assessmentId: string,
  ) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.getAssessmentDetail(assessmentId, tenantId);
  }

  @Get('assessments/:assessmentId/roster')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  async getAssessmentRoster(
    @Request() req: AuthenticatedRequest,
    @Param('assessmentId') assessmentId: string,
  ) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.getAssessmentRoster(assessmentId, tenantId);
  }

  @Post('assessments/:assessmentId/grades')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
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
  async getAnalyticsClasses(@Request() req: AuthenticatedRequest) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.getAnalyticsClasses(req.user.sub, tenantId);
  }

  @Get('analytics/performance')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  async getAnalyticsPerformance(@Request() req: AuthenticatedRequest) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.getAnalyticsPerformance(req.user.sub, tenantId);
  }

  @Get('analytics/assignment-stats')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  async getAssignmentStats(@Request() req: AuthenticatedRequest) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.getAssignmentStats(req.user.sub, tenantId);
  }

  @Get('classes/:classId/parents')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  async getClassParents(
    @Request() req: AuthenticatedRequest,
    @Param('classId') classId: string,
  ) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.getClassParents(classId, tenantId);
  }

  @Get('parents')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  async getAllParents(@Request() req: AuthenticatedRequest) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.getAllParents(req.user.sub, tenantId);
  }

  @Post('parents/by-ids')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  async getParentsByIds(
    @Request() req: AuthenticatedRequest,
    @Body() dto: GetParentsByIdsDto,
  ) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.getParentsByIds(dto.ids, tenantId);
  }

  @Get('term-assessments')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  async getTermAssessments(@Request() req: AuthenticatedRequest) {
    const tenantId = req.tenantId ?? '';
    return this.teacherService.getTermAssessments(tenantId);
  }

  @Get('cats')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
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
  async getClassStudentCount(
    @Request() req: AuthenticatedRequest,
    @Param('classId') classId: string,
  ) {
    const tenantId = req.tenantId ?? '';
    const count = await this.teacherService.getClassStudentCount(classId, tenantId);
    return { count };
  }
}

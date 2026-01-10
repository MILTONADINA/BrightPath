import {
  Controller,
  Get,
  Post,
  Delete,
  UseGuards,
  Query,
  Param,
  Body,
} from '@nestjs/common';
import { TeacherService } from './teacher.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';

@Controller('teacher')
@UseGuards(SupabaseGuard, RolesGuard)
export class TeacherController {
  constructor(private readonly teacherService: TeacherService) {}

  @Get('profile')
  @Roles(UserRole.TEACHER, UserRole.ADMIN, UserRole.PRINCIPAL)
  async getStaffRecord(@CurrentUser() user: { id: string }) {
    return this.teacherService.getStaffRecord(user.id);
  }

  @Get('classes')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  async getTeacherClasses(@CurrentUser() user: { id: string }) {
    return this.teacherService.getTeacherClasses(user.id);
  }

  @Get('timetable')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  async getTimetable(
    @CurrentUser() user: { id: string },
    @Query('date') date?: string,
  ) {
    return this.teacherService.getTimetable(user.id, date);
  }

  @Get('stats')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  async getTeacherStats(@CurrentUser() user: { id: string }) {
    return this.teacherService.getTeacherStats(user.id);
  }

  @Get('lms/stats')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  async getLMSStats(@CurrentUser() user: { id: string }) {
    return this.teacherService.getLMSStats(user.id);
  }

  @Get('assignments')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  async getTeacherAssignments(@CurrentUser() user: { id: string }) {
    return this.teacherService.getTeacherAssignments(user.id);
  }

  @Get('classes/:classId/enrollments')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  async getClassEnrollments(@Param('classId') classId: string) {
    return this.teacherService.getClassEnrollments(classId);
  }

  @Get('classes/:classId/subjects/:subjectId/grades')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  async getClassGrades(
    @Param('classId') classId: string,
    @Param('subjectId') subjectId: string,
    @Query('termId') termId?: string,
  ) {
    return this.teacherService.getClassGrades(classId, subjectId, termId);
  }

  @Get('materials')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  getTeacherMaterials(@CurrentUser() user: { id: string }) {
    return this.teacherService.getTeacherMaterials(user.id);
  }

  @Get('assignments/recent')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  async getRecentAssignments(
    @CurrentUser() user: { id: string },
    @Query('limit') limit?: number,
  ) {
    return this.teacherService.getRecentAssignments(
      user.id,
      limit ? Number(limit) : 5,
    );
  }

  @Get('submissions/recent')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  async getRecentSubmissions(
    @CurrentUser() user: { id: string },
    @Query('limit') limit?: number,
  ) {
    return this.teacherService.getRecentSubmissions(
      user.id,
      limit ? Number(limit) : 10,
    );
  }

  @Get('term')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  async getCurrentTerm(@CurrentUser() user: { id: string }) {
    const staff = await this.teacherService.getStaffRecord(user.id);
    if (!staff) return null;
    return this.teacherService.getCurrentTerm(staff.tenant_id);
  }

  // ============================================
  // NEW ENDPOINTS
  // ============================================

  @Get('students')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  async getTeacherStudents(@CurrentUser() user: { id: string }) {
    return this.teacherService.getTeacherStudents(user.id);
  }

  @Get('homework')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  async getHomework(
    @CurrentUser() user: { id: string },
    @Query('classId') classId?: string,
  ) {
    return this.teacherService.getHomework(user.id, classId);
  }

  @Post('homework')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  async createHomework(
    @CurrentUser() user: { id: string; tenant_id?: string },
    @Body()
    body: {
      title: string;
      description?: string;
      class_id: string;
      subject_id: string;
      due_date?: string;
    },
  ) {
    const staff = await this.teacherService.getStaffRecord(user.id);
    return this.teacherService.createHomework({
      ...body,
      created_by: user.id,
      tenant_id: staff?.tenant_id ?? '',
    });
  }

  @Get('my-classes')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  async getMyClasses(@CurrentUser() user: { id: string }) {
    return this.teacherService.getMyClasses(user.id);
  }

  @Get('classes/:classId/roster')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  async getClassRoster(@Param('classId') classId: string) {
    return this.teacherService.getClassRoster(classId);
  }

  @Get('subjects')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  async getSubjects(@CurrentUser() user: { id: string }) {
    return this.teacherService.getTeacherSubjects(user.id);
  }

  @Get('courses')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  async getCourses(@CurrentUser() user: { id: string }) {
    return this.teacherService.getTeacherCourses(user.id);
  }

  @Get('classes-subjects')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  async getClassesAndSubjects(@CurrentUser() user: { id: string }) {
    return this.teacherService.getClassesAndSubjects(user.id);
  }

  @Get('assessments')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  async getAssessments(@CurrentUser() user: { id: string }) {
    return this.teacherService.getTeacherAssessments(user.id);
  }

  @Post('assessments')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  async createAssessment(
    @CurrentUser() user: { id: string },
    @Body()
    body: {
      title: string;
      type: string;
      class_id: string;
      subject_id: string;
      date?: string;
      max_marks?: number;
      term_id?: string;
    },
  ) {
    const staff = await this.teacherService.getStaffRecord(user.id);
    if (!staff) throw new Error('Staff record not found');
    return this.teacherService.createAssessment({
      ...body,
      tenant_id: staff.tenant_id,
    });
  }

  @Delete('assessments/:assessmentId')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  async deleteAssessment(@Param('assessmentId') assessmentId: string) {
    return this.teacherService.deleteAssessment(assessmentId);
  }

  @Get('assessments/:assessmentId')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  async getAssessmentDetail(@Param('assessmentId') assessmentId: string) {
    return this.teacherService.getAssessmentDetail(assessmentId);
  }

  @Get('assessments/:assessmentId/roster')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  async getAssessmentRoster(@Param('assessmentId') assessmentId: string) {
    return this.teacherService.getAssessmentRoster(assessmentId);
  }

  @Post('assessments/:assessmentId/grades')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  async saveGrades(
    @CurrentUser() user: { id: string },
    @Param('assessmentId') assessmentId: string,
    @Body()
    body: { grades: { student_id: string; marks: number; grade?: string }[] },
  ) {
    return this.teacherService.saveGrades(assessmentId, body.grades, user.id);
  }

  @Get('analytics/classes')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  async getAnalyticsClasses(@CurrentUser() user: { id: string }) {
    return this.teacherService.getAnalyticsClasses(user.id);
  }

  @Get('analytics/performance')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  async getAnalyticsPerformance(@CurrentUser() user: { id: string }) {
    return this.teacherService.getAnalyticsPerformance(user.id);
  }

  @Get('analytics/assignment-stats')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  async getAssignmentStats(@CurrentUser() user: { id: string }) {
    return this.teacherService.getAssignmentStats(user.id);
  }

  @Get('classes/:classId/parents')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  async getClassParents(@Param('classId') classId: string) {
    return this.teacherService.getClassParents(classId);
  }

  @Get('parents')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  async getAllParents(@CurrentUser() user: { id: string }) {
    return this.teacherService.getAllParents(user.id);
  }

  @Post('parents/by-ids')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  async getParentsByIds(@Body() body: { ids: string[] }) {
    return this.teacherService.getParentsByIds(body.ids);
  }

  @Get('term-assessments')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  async getTermAssessments(@CurrentUser() user: { id: string }) {
    const staff = await this.teacherService.getStaffRecord(user.id);
    if (!staff) return [];
    return this.teacherService.getTermAssessments(staff.tenant_id);
  }

  @Get('cats')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  async getCATs(
    @Query('classId') classId: string,
    @Query('termId') termId: string,
  ) {
    return this.teacherService.getCATs(classId, termId);
  }

  @Get('grade-status')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  async getGradeStatus(
    @Query('classId') classId: string,
    @Query('subjectId') subjectId: string,
  ) {
    return this.teacherService.getGradeStatus(classId, subjectId);
  }

  @Get('classes/:classId/count')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  async getClassStudentCount(@Param('classId') classId: string) {
    const count = await this.teacherService.getClassStudentCount(classId);
    return { count };
  }
}

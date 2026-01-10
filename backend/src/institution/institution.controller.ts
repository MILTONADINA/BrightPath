import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
} from '@nestjs/common';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { PrePrimaryService } from './services/pre-primary.service';
import { PrimaryService } from './services/primary.service';
import { JssService } from './services/jss.service';
import { SecondaryService } from './services/secondary.service';
import {
  CreateActivityAssessmentDto,
  RecordMilestoneProgressDto,
  CreateDailyReportDto,
  RecordFeedingLogDto,
  RecordNapLogDto,
  RecordToiletLogDto,
  UpdateKCPEProgressDto,
  RecordReadingAssessmentDto,
  CreatePracticalAssessmentDto,
  RecordPracticalScoreDto,
  CreateCareerActivityDto,
  RecordCareerInterestDto,
  JoinClubDto,
  CreateClubDto,
  UpdateClubDto,
  LeaveClubDto,
  AppointPrefectDto,
  CreateUniversityApplicationDto,
  UpdateUniversityApplicationDto,
  CreateCareerAssessmentDto,
  AssignPrefectDutyDto,
  CreateSubjectCombinationDto,
  RegisterSubjectCombinationDto,
  WithdrawSubjectCombinationDto,
} from './dto/institution.dto';

@Controller('institution')
@UseGuards(SupabaseGuard, RolesGuard)
export class InstitutionController {
  constructor(
    private readonly prePrimaryService: PrePrimaryService,
    private readonly primaryService: PrimaryService,
    private readonly jssService: JssService,
    private readonly secondaryService: SecondaryService,
  ) {}

  // ----------------------------------------------------------------------
  // Pre-Primary
  // ----------------------------------------------------------------------

  @Get('pre-primary/activity-assessments')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL)
  getPrePrimaryAssessments(
    @Request() req: AuthenticatedRequest,
    @Query('student_id') studentId?: string,
  ) {
    return this.prePrimaryService.findAll(req.user.sub, studentId);
  }

  @Post('pre-primary/activity-assessments')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  createPrePrimaryAssessment(
    @Request() req: AuthenticatedRequest,
    @Body() data: CreateActivityAssessmentDto,
  ) {
    return this.prePrimaryService.create(req.user.sub, data);
  }

  @Get('pre-primary/activity-assessments/stats')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL)
  getPrePrimaryStats(@Request() req: AuthenticatedRequest) {
    return this.prePrimaryService.getStats(req.user.sub);
  }

  @Get('pre-primary/active-students')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  getActivePrePrimaryStudents(@Request() req: AuthenticatedRequest) {
    return this.prePrimaryService.getActiveStudents(req.user.sub);
  }

  @Get('pre-primary/milestones')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  getDevelopmentalMilestones(
    @Request() req: AuthenticatedRequest,
    @Query('domain') domain?: string,
  ) {
    return this.prePrimaryService.getMilestones(req.user.sub, domain);
  }

  @Get('pre-primary/students/:studentId/milestones')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PARENT)
  getChildMilestoneProgress(
    @Request() req: AuthenticatedRequest,
    @Param('studentId') studentId: string,
  ) {
    return this.prePrimaryService.getMilestoneProgress(req.user.sub, studentId);
  }

  @Post('pre-primary/milestones/progress')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  recordMilestoneProgress(
    @Request() req: AuthenticatedRequest,
    @Body() data: RecordMilestoneProgressDto,
  ) {
    return this.prePrimaryService.recordMilestoneProgress(req.user.sub, data);
  }

  @Get('pre-primary/activity-reports')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PARENT)
  getDailyActivityReports(
    @Request() req: AuthenticatedRequest,
    @Query('studentId') studentId?: string,
    @Query('date') date?: string,
  ) {
    return this.prePrimaryService.getDailyReports(
      req.user.sub,
      studentId,
      date,
    );
  }

  @Post('pre-primary/activity-reports')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  createDailyActivityReport(
    @Request() req: AuthenticatedRequest,
    @Body() data: CreateDailyReportDto,
  ) {
    return this.prePrimaryService.createDailyReport(req.user.sub, data);
  }

  @Post('pre-primary/feeding-logs')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  recordFeedingLog(
    @Request() req: AuthenticatedRequest,
    @Body() data: RecordFeedingLogDto,
  ) {
    return this.prePrimaryService.recordFeedingLog(req.user.sub, data);
  }

  @Get('pre-primary/students/:studentId/feeding-logs')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PARENT)
  getFeedingLogs(
    @Request() req: AuthenticatedRequest,
    @Param('studentId') studentId: string,
  ) {
    return this.prePrimaryService.getFeedingLogs(req.user.sub, studentId);
  }

  @Post('pre-primary/nap-logs')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  recordNapLog(
    @Request() req: AuthenticatedRequest,
    @Body() data: RecordNapLogDto,
  ) {
    return this.prePrimaryService.recordNapLog(req.user.sub, data);
  }

  @Get('pre-primary/students/:studentId/toilet-logs')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PARENT)
  getToiletTrainingLogs(
    @Request() req: AuthenticatedRequest,
    @Param('studentId') studentId: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.prePrimaryService.getToiletLogs(
      req.user.sub,
      studentId,
      startDate,
      endDate,
    );
  }

  @Post('pre-primary/toilet-logs')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  recordToiletTrainingLog(
    @Request() req: AuthenticatedRequest,
    @Body() data: RecordToiletLogDto,
  ) {
    return this.prePrimaryService.recordToiletLog(req.user.sub, data);
  }

  // ----------------------------------------------------------------------
  // Primary (KCPE)
  // ----------------------------------------------------------------------

  @Get('primary/kcpe-prep')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL, UserRole.STUDENT)
  getKCPEModules(
    @Request() req: AuthenticatedRequest,
    @Query('subject') subject?: string,
  ) {
    return this.primaryService.findAllModules(req.user.sub, subject);
  }

  @Get('primary/kcpe-progress')
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.PRINCIPAL,
    UserRole.STUDENT,
    UserRole.PARENT,
  )
  getKCPEProgress(
    @Request() req: AuthenticatedRequest,
    @Query('student_id') studentId?: string,
  ) {
    return this.primaryService.getProgress(req.user.sub, studentId);
  }

  @Patch('primary/kcpe-progress')
  @Roles(UserRole.STUDENT, UserRole.TEACHER)
  updateKCPEProgress(
    @Request() req: AuthenticatedRequest,
    @Body() data: UpdateKCPEProgressDto,
  ) {
    return this.primaryService.updateProgress(
      req.user.sub,
      data as unknown as Record<string, unknown>,
    );
  }

  @Get('primary/kcpe-stats')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL)
  getKCPEStats(@Request() req: AuthenticatedRequest) {
    return this.primaryService.getStats(req.user.sub);
  }

  // ----------------------------------------------------------------------
  // JSS (Junior Secondary)
  // ----------------------------------------------------------------------

  @Get('jss/practical-assessments')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL, UserRole.STUDENT)
  getJSSAssessments(
    @Request() req: AuthenticatedRequest,
    @Query('subject') subject?: string,
  ) {
    return this.jssService.findAllAssessments(req.user.sub, subject);
  }

  @Post('jss/practical-assessments')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  createJSSAssessment(
    @Request() req: AuthenticatedRequest,
    @Body() data: CreatePracticalAssessmentDto,
  ) {
    return this.jssService.createAssessment(req.user.sub, data);
  }

  @Get('jss/subject-pathways')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT)
  getSubjectPathways(@Request() req: AuthenticatedRequest) {
    return this.jssService.getSubjectPathways(req.user.sub);
  }

  @Get('jss/practical-scores')
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.PRINCIPAL,
    UserRole.STUDENT,
    UserRole.PARENT,
  )
  getJSSScores(
    @Request() req: AuthenticatedRequest,
    @Query('assessment_id') assessmentId?: string,
    @Query('student_id') studentId?: string,
  ) {
    return this.jssService.getScores(req.user.sub, assessmentId, studentId);
  }

  @Post('jss/practical-scores')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  recordJSSScore(
    @Request() req: AuthenticatedRequest,
    @Body() data: RecordPracticalScoreDto,
  ) {
    return this.jssService.recordScore(req.user.sub, data);
  }

  // Career Exploration
  @Get('jss/career-exploration')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL, UserRole.STUDENT)
  getCareerActivities(
    @Request() req: AuthenticatedRequest,
    @Query('category') category?: string,
  ) {
    return this.jssService.findAllCareerActivities(req.user.sub, category);
  }

  @Post('jss/career-exploration')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  createCareerActivity(
    @Request() req: AuthenticatedRequest,
    @Body() data: CreateCareerActivityDto,
  ) {
    return this.jssService.createCareerActivity(req.user.sub, data);
  }

  @Get('jss/career-interests')
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.PRINCIPAL,
    UserRole.STUDENT,
    UserRole.PARENT,
  )
  getCareerInterests(
    @Request() req: AuthenticatedRequest,
    @Query('student_id') studentId?: string,
  ) {
    return this.jssService.getCareerInterests(req.user.sub, studentId);
  }

  @Post('jss/career-interests')
  @Roles(UserRole.STUDENT, UserRole.TEACHER)
  recordCareerInterest(
    @Request() req: AuthenticatedRequest,
    @Body() data: RecordCareerInterestDto,
  ) {
    return this.jssService.recordCareerInterest(req.user.sub, data);
  }

  // ----------------------------------------------------------------------
  // Secondary
  // ----------------------------------------------------------------------

  @Get('secondary/form-streams')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL)
  getFormStreams(@Request() req: AuthenticatedRequest) {
    return this.secondaryService.getFormStreams(req.user.sub);
  }

  @Get('secondary/form-rankings')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL)
  getFormRankings(
    @Request() req: AuthenticatedRequest,
    @Query('academic_year_id') academicYearId?: string,
    @Query('term') term?: number,
    @Query('form') form?: number,
    @Query('stream') stream?: string,
  ) {
    return this.secondaryService.getFormRankings(
      req.user.sub,
      form,
      stream,
      term,
      academicYearId,
    );
  }

  @Get('secondary/subject-combinations')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL)
  getSubjectCombinations(@Request() req: AuthenticatedRequest) {
    return this.secondaryService.getSubjectCombinations(req.user.sub);
  }

  @Post('secondary/subject-combinations')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  createSubjectCombination(
    @Request() req: AuthenticatedRequest,
    @Body() data: CreateSubjectCombinationDto,
  ) {
    return this.secondaryService.createSubjectCombination(req.user.sub, data);
  }

  @Get('secondary/prefect-board')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL, UserRole.STUDENT)
  getPrefectBoard(@Request() req: AuthenticatedRequest) {
    return this.secondaryService.getPrefectBoard(req.user.sub);
  }

  @Post('secondary/prefect-board')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL)
  appointPrefect(
    @Request() req: AuthenticatedRequest,
    @Body() data: AppointPrefectDto,
  ) {
    return this.secondaryService.appointPrefect(req.user.sub, data);
  }

  @Delete('secondary/prefect-board/:id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL)
  removePrefect(@Request() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.secondaryService.removePrefect(req.user.sub, id);
  }

  @Get('secondary/prefect-duty-roster')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL, UserRole.STUDENT)
  getPrefectDutyRoster(@Request() req: AuthenticatedRequest) {
    return this.secondaryService.getPrefectDutyRoster(req.user.sub);
  }

  @Get('primary/reading-levels')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  getReadingLevels(
    @Request() req: AuthenticatedRequest,
    @Query('classId') classId?: string,
  ) {
    return this.primaryService.getReadingLevels(req.user.sub, classId);
  }

  @Post('primary/reading-levels')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  recordReadingAssessment(
    @Request() req: AuthenticatedRequest,
    @Body() data: RecordReadingAssessmentDto,
  ) {
    return this.primaryService.recordReadingAssessment(
      req.user.sub,
      data as unknown as Record<string, unknown>,
    );
  }

  @Get('junior-secondary/clubs')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT)
  getStudentClubs(
    @Request() req: AuthenticatedRequest,
    @Query('category') category?: string,
  ) {
    return this.jssService.getClubs(req.user.sub, category);
  }

  @Get('junior-secondary/club-memberships')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT)
  getClubMemberships(
    @Request() req: AuthenticatedRequest,
    @Query('clubId') clubId?: string,
    @Query('studentId') studentId?: string,
  ) {
    return this.jssService.getClubMemberships(req.user.sub, clubId, studentId);
  }

  @Post('junior-secondary/clubs/join')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT)
  joinClub(@Request() req: AuthenticatedRequest, @Body() data: JoinClubDto) {
    return this.jssService.joinClub(req.user.sub, data);
  }

  @Post('junior-secondary/clubs')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  createClub(
    @Request() req: AuthenticatedRequest,
    @Body() data: CreateClubDto,
  ) {
    return this.jssService.createClub(req.user.sub, data);
  }

  @Patch('junior-secondary/clubs/:id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  updateClub(
    @Request() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() data: UpdateClubDto,
  ) {
    return this.jssService.updateClub(req.user.sub, id, data);
  }

  @Delete('junior-secondary/clubs/:id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  deleteClub(@Request() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.jssService.deleteClub(req.user.sub, id);
  }

  @Post('junior-secondary/clubs/leave')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT)
  leaveClub(@Request() req: AuthenticatedRequest, @Body() data: LeaveClubDto) {
    return this.jssService.leaveClub(req.user.sub, data);
  }

  @Get('secondary/university-applications')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT)
  getUniversityApplications(
    @Request() req: AuthenticatedRequest,
    @Query('studentId') studentId?: string,
    @Query('status') status?: string,
  ) {
    return this.secondaryService.getUniversityApplications(
      req.user.sub,
      studentId,
      status,
    );
  }

  @Post('secondary/university-applications')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT)
  createUniversityApplication(
    @Request() req: AuthenticatedRequest,
    @Body() data: CreateUniversityApplicationDto,
  ) {
    return this.secondaryService.createUniversityApplication(
      req.user.sub,
      data,
    );
  }

  @Patch('secondary/university-applications/:id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT)
  updateUniversityApplication(
    @Request() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() data: UpdateUniversityApplicationDto,
  ) {
    return this.secondaryService.updateUniversityApplication(
      req.user.sub,
      id,
      data,
    );
  }

  @Get('secondary/students/:studentId/career-assessments')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT, UserRole.PARENT)
  getCareerAssessments(
    @Request() req: AuthenticatedRequest,
    @Param('studentId') studentId: string,
  ) {
    return this.secondaryService.getCareerAssessments(req.user.sub, studentId);
  }

  @Post('secondary/career-assessments')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  createCareerAssessment(
    @Request() req: AuthenticatedRequest,
    @Body() data: CreateCareerAssessmentDto,
  ) {
    return this.secondaryService.createCareerAssessment(req.user.sub, data);
  }

  @Post('secondary/prefect-duty-roster')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  assignPrefectDuty(
    @Request() req: AuthenticatedRequest,
    @Body() data: AssignPrefectDutyDto,
  ) {
    return this.secondaryService.assignPrefectDuty(req.user.sub, data);
  }

  // ----------------------------------------------------------------------
  // Course Registration (Subject Combinations)
  // ----------------------------------------------------------------------

  @Get('secondary/course-registrations')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT, UserRole.PARENT)
  getStudentSubjectRegistrations(
    @Request() req: AuthenticatedRequest,
    @Query('studentId') studentId?: string,
  ) {
    return this.secondaryService.getStudentSubjectRegistrations(
      req.user.sub,
      studentId,
    );
  }

  @Post('secondary/course-registrations')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT)
  registerSubjectCombination(
    @Request() req: AuthenticatedRequest,
    @Body() data: RegisterSubjectCombinationDto,
  ) {
    return this.secondaryService.registerSubjectCombination(req.user.sub, data);
  }

  @Delete('secondary/course-registrations')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT)
  withdrawSubjectCombination(
    @Request() req: AuthenticatedRequest,
    @Body() data: WithdrawSubjectCombinationDto,
  ) {
    return this.secondaryService.withdrawSubjectCombination(req.user.sub, data);
  }
}

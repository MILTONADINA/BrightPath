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
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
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

@ApiTags('Institution')
@ApiBearerAuth('supabase-jwt')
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

  @ApiOperation({ summary: 'List pre-primary activity assessments' })
  @ApiResponse({ status: 200, description: 'List pre-primary activity assessments' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Get('pre-primary/activity-assessments')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'List pre-primary activity assessments' })
  @ApiResponse({ status: 200, description: 'Activity assessments returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getPrePrimaryAssessments(
    @Request() req: AuthenticatedRequest,
    @Query('student_id') studentId?: string,
  ) {
    return this.prePrimaryService.findAll(req.user.sub, studentId);
  }

  @Post('pre-primary/activity-assessments')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Create a pre-primary activity assessment' })
  @ApiResponse({ status: 201, description: 'Activity assessment created successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  createPrePrimaryAssessment(
    @Request() req: AuthenticatedRequest,
    @Body() data: CreateActivityAssessmentDto,
  ) {
    return this.prePrimaryService.create(req.user.sub, data);
  }

  @Get('pre-primary/activity-assessments/stats')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Get pre-primary assessment statistics' })
  @ApiResponse({ status: 200, description: 'Statistics returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getPrePrimaryStats(@Request() req: AuthenticatedRequest) {
    return this.prePrimaryService.getStats(req.user.sub);
  }

  @Get('pre-primary/active-students')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get active pre-primary students' })
  @ApiResponse({ status: 200, description: 'Active students returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getActivePrePrimaryStudents(@Request() req: AuthenticatedRequest) {
    return this.prePrimaryService.getActiveStudents(req.user.sub);
  }

  @Get('pre-primary/milestones')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get developmental milestones' })
  @ApiResponse({ status: 200, description: 'Milestones returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getDevelopmentalMilestones(
    @Request() req: AuthenticatedRequest,
    @Query('domain') domain?: string,
  ) {
    return this.prePrimaryService.getMilestones(req.user.sub, domain);
  }

  @Get('pre-primary/students/:studentId/milestones')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PARENT)
  @ApiOperation({ summary: 'Get milestone progress for a student' })
  @ApiResponse({ status: 200, description: 'Milestone progress returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getChildMilestoneProgress(
    @Request() req: AuthenticatedRequest,
    @Param('studentId', ParseUUIDPipe) studentId: string,
  ) {
    return this.prePrimaryService.getMilestoneProgress(req.user.sub, studentId);
  }

  @Post('pre-primary/milestones/progress')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Record milestone progress' })
  @ApiResponse({ status: 201, description: 'Milestone progress recorded successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  recordMilestoneProgress(
    @Request() req: AuthenticatedRequest,
    @Body() data: RecordMilestoneProgressDto,
  ) {
    return this.prePrimaryService.recordMilestoneProgress(req.user.sub, data);
  }

  @Get('pre-primary/activity-reports')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PARENT)
  @ApiOperation({ summary: 'Get daily activity reports' })
  @ApiResponse({ status: 200, description: 'Activity reports returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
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
  @ApiOperation({ summary: 'Create a daily activity report' })
  @ApiResponse({ status: 201, description: 'Activity report created successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  createDailyActivityReport(
    @Request() req: AuthenticatedRequest,
    @Body() data: CreateDailyReportDto,
  ) {
    return this.prePrimaryService.createDailyReport(req.user.sub, data);
  }

  @Post('pre-primary/feeding-logs')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Record a feeding log' })
  @ApiResponse({ status: 201, description: 'Feeding log recorded successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  recordFeedingLog(
    @Request() req: AuthenticatedRequest,
    @Body() data: RecordFeedingLogDto,
  ) {
    return this.prePrimaryService.recordFeedingLog(req.user.sub, data);
  }

  @Get('pre-primary/students/:studentId/feeding-logs')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PARENT)
  @ApiOperation({ summary: 'Get feeding logs for a student' })
  @ApiResponse({ status: 200, description: 'Feeding logs returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getFeedingLogs(
    @Request() req: AuthenticatedRequest,
    @Param('studentId', ParseUUIDPipe) studentId: string,
  ) {
    return this.prePrimaryService.getFeedingLogs(req.user.sub, studentId);
  }

  @Post('pre-primary/nap-logs')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Record a nap log' })
  @ApiResponse({ status: 201, description: 'Nap log recorded successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  recordNapLog(
    @Request() req: AuthenticatedRequest,
    @Body() data: RecordNapLogDto,
  ) {
    return this.prePrimaryService.recordNapLog(req.user.sub, data);
  }

  @Get('pre-primary/students/:studentId/toilet-logs')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PARENT)
  @ApiOperation({ summary: 'Get toilet training logs for a student' })
  @ApiResponse({ status: 200, description: 'Toilet logs returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getToiletTrainingLogs(
    @Request() req: AuthenticatedRequest,
    @Param('studentId', ParseUUIDPipe) studentId: string,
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
  @ApiOperation({ summary: 'Record a toilet training log' })
  @ApiResponse({ status: 201, description: 'Toilet log recorded successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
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
  @ApiOperation({ summary: 'Get KCPE preparation modules' })
  @ApiResponse({ status: 200, description: 'KCPE modules returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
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
  @ApiOperation({ summary: 'Get KCPE progress for a student' })
  @ApiResponse({ status: 200, description: 'KCPE progress returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getKCPEProgress(
    @Request() req: AuthenticatedRequest,
    @Query('student_id') studentId?: string,
  ) {
    return this.primaryService.getProgress(req.user.sub, studentId);
  }

  @Patch('primary/kcpe-progress')
  @Roles(UserRole.STUDENT, UserRole.TEACHER)
  @ApiOperation({ summary: 'Update KCPE progress' })
  @ApiResponse({ status: 200, description: 'KCPE progress updated successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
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
  @ApiOperation({ summary: 'Get KCPE statistics' })
  @ApiResponse({ status: 200, description: 'KCPE statistics returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getKCPEStats(@Request() req: AuthenticatedRequest) {
    return this.primaryService.getStats(req.user.sub);
  }

  // ----------------------------------------------------------------------
  // JSS (Junior Secondary)
  // ----------------------------------------------------------------------

  @Get('jss/practical-assessments')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL, UserRole.STUDENT)
  @ApiOperation({ summary: 'List JSS practical assessments' })
  @ApiResponse({ status: 200, description: 'Practical assessments returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getJSSAssessments(
    @Request() req: AuthenticatedRequest,
    @Query('subject') subject?: string,
  ) {
    return this.jssService.findAllAssessments(req.user.sub, subject);
  }

  @Post('jss/practical-assessments')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Create a JSS practical assessment' })
  @ApiResponse({ status: 201, description: 'Practical assessment created successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  createJSSAssessment(
    @Request() req: AuthenticatedRequest,
    @Body() data: CreatePracticalAssessmentDto,
  ) {
    return this.jssService.createAssessment(req.user.sub, data);
  }

  @Get('jss/subject-pathways')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT)
  @ApiOperation({ summary: 'Get JSS subject pathways' })
  @ApiResponse({ status: 200, description: 'Subject pathways returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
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
  @ApiOperation({ summary: 'Get JSS practical scores' })
  @ApiResponse({ status: 200, description: 'Practical scores returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getJSSScores(
    @Request() req: AuthenticatedRequest,
    @Query('assessment_id') assessmentId?: string,
    @Query('student_id') studentId?: string,
  ) {
    return this.jssService.getScores(req.user.sub, assessmentId, studentId);
  }

  @Post('jss/practical-scores')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Record a JSS practical score' })
  @ApiResponse({ status: 201, description: 'Practical score recorded successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  recordJSSScore(
    @Request() req: AuthenticatedRequest,
    @Body() data: RecordPracticalScoreDto,
  ) {
    return this.jssService.recordScore(req.user.sub, data);
  }

  // Career Exploration
  @Get('jss/career-exploration')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL, UserRole.STUDENT)
  @ApiOperation({ summary: 'List career exploration activities' })
  @ApiResponse({ status: 200, description: 'Career activities returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getCareerActivities(
    @Request() req: AuthenticatedRequest,
    @Query('category') category?: string,
  ) {
    return this.jssService.findAllCareerActivities(req.user.sub, category);
  }

  @Post('jss/career-exploration')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Create a career exploration activity' })
  @ApiResponse({ status: 201, description: 'Career activity created successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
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
  @ApiOperation({ summary: 'Get career interests' })
  @ApiResponse({ status: 200, description: 'Career interests returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getCareerInterests(
    @Request() req: AuthenticatedRequest,
    @Query('student_id') studentId?: string,
  ) {
    return this.jssService.getCareerInterests(req.user.sub, studentId);
  }

  @Post('jss/career-interests')
  @Roles(UserRole.STUDENT, UserRole.TEACHER)
  @ApiOperation({ summary: 'Record a career interest' })
  @ApiResponse({ status: 201, description: 'Career interest recorded successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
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
  @ApiOperation({ summary: 'Get form streams' })
  @ApiResponse({ status: 200, description: 'Form streams returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getFormStreams(@Request() req: AuthenticatedRequest) {
    return this.secondaryService.getFormStreams(req.user.sub);
  }

  @Get('secondary/form-rankings')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Get form rankings' })
  @ApiResponse({ status: 200, description: 'Form rankings returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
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
  @ApiOperation({ summary: 'Get subject combinations' })
  @ApiResponse({ status: 200, description: 'Subject combinations returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getSubjectCombinations(@Request() req: AuthenticatedRequest) {
    return this.secondaryService.getSubjectCombinations(req.user.sub);
  }

  @Post('secondary/subject-combinations')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Create a subject combination' })
  @ApiResponse({ status: 201, description: 'Subject combination created successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  createSubjectCombination(
    @Request() req: AuthenticatedRequest,
    @Body() data: CreateSubjectCombinationDto,
  ) {
    return this.secondaryService.createSubjectCombination(req.user.sub, data);
  }

  @Get('secondary/prefect-board')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL, UserRole.STUDENT)
  @ApiOperation({ summary: 'Get prefect board' })
  @ApiResponse({ status: 200, description: 'Prefect board returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getPrefectBoard(@Request() req: AuthenticatedRequest) {
    return this.secondaryService.getPrefectBoard(req.user.sub);
  }

  @Post('secondary/prefect-board')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Appoint a prefect' })
  @ApiResponse({ status: 201, description: 'Prefect appointed successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  appointPrefect(
    @Request() req: AuthenticatedRequest,
    @Body() data: AppointPrefectDto,
  ) {
    return this.secondaryService.appointPrefect(req.user.sub, data);
  }

  @Delete('secondary/prefect-board/:id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Remove a prefect' })
  @ApiResponse({ status: 200, description: 'Prefect removed successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Prefect not found' })
  removePrefect(@Request() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.secondaryService.removePrefect(req.user.sub, id);
  }

  @Get('secondary/prefect-duty-roster')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL, UserRole.STUDENT)
  @ApiOperation({ summary: 'Get prefect duty roster' })
  @ApiResponse({ status: 200, description: 'Duty roster returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getPrefectDutyRoster(@Request() req: AuthenticatedRequest) {
    return this.secondaryService.getPrefectDutyRoster(req.user.sub);
  }

  @Get('primary/reading-levels')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get reading levels' })
  @ApiResponse({ status: 200, description: 'Reading levels returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getReadingLevels(
    @Request() req: AuthenticatedRequest,
    @Query('classId') classId?: string,
  ) {
    return this.primaryService.getReadingLevels(req.user.sub, classId);
  }

  @Post('primary/reading-levels')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Record a reading assessment' })
  @ApiResponse({ status: 201, description: 'Reading assessment recorded successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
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
  @ApiOperation({ summary: 'List student clubs' })
  @ApiResponse({ status: 200, description: 'Clubs returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getStudentClubs(
    @Request() req: AuthenticatedRequest,
    @Query('category') category?: string,
  ) {
    return this.jssService.getClubs(req.user.sub, category);
  }

  @Get('junior-secondary/club-memberships')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT)
  @ApiOperation({ summary: 'Get club memberships' })
  @ApiResponse({ status: 200, description: 'Club memberships returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getClubMemberships(
    @Request() req: AuthenticatedRequest,
    @Query('clubId') clubId?: string,
    @Query('studentId') studentId?: string,
  ) {
    return this.jssService.getClubMemberships(req.user.sub, clubId, studentId);
  }

  @Post('junior-secondary/clubs/join')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT)
  @ApiOperation({ summary: 'Join a club' })
  @ApiResponse({ status: 201, description: 'Joined club successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  joinClub(@Request() req: AuthenticatedRequest, @Body() data: JoinClubDto) {
    return this.jssService.joinClub(req.user.sub, data);
  }

  @Post('junior-secondary/clubs')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Create a club' })
  @ApiResponse({ status: 201, description: 'Club created successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  createClub(
    @Request() req: AuthenticatedRequest,
    @Body() data: CreateClubDto,
  ) {
    return this.jssService.createClub(req.user.sub, data);
  }

  @Patch('junior-secondary/clubs/:id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Update a club' })
  @ApiResponse({ status: 200, description: 'Club updated successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Club not found' })
  updateClub(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateClubDto,
  ) {
    return this.jssService.updateClub(req.user.sub, id, data);
  }

  @Delete('junior-secondary/clubs/:id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Delete a club' })
  @ApiResponse({ status: 200, description: 'Club deleted successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Club not found' })
  deleteClub(@Request() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.jssService.deleteClub(req.user.sub, id);
  }

  @Post('junior-secondary/clubs/leave')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT)
  @ApiOperation({ summary: 'Leave a club' })
  @ApiResponse({ status: 201, description: 'Left club successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  leaveClub(@Request() req: AuthenticatedRequest, @Body() data: LeaveClubDto) {
    return this.jssService.leaveClub(req.user.sub, data);
  }

  @Get('secondary/university-applications')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT)
  @ApiOperation({ summary: 'List university applications' })
  @ApiResponse({ status: 200, description: 'University applications returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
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
  @ApiOperation({ summary: 'Create a university application' })
  @ApiResponse({ status: 201, description: 'University application created successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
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
  @ApiOperation({ summary: 'Update a university application' })
  @ApiResponse({ status: 200, description: 'University application updated successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Application not found' })
  updateUniversityApplication(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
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
  @ApiOperation({ summary: 'Get career assessments for a student' })
  @ApiResponse({ status: 200, description: 'Career assessments returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getCareerAssessments(
    @Request() req: AuthenticatedRequest,
    @Param('studentId', ParseUUIDPipe) studentId: string,
  ) {
    return this.secondaryService.getCareerAssessments(req.user.sub, studentId);
  }

  @Post('secondary/career-assessments')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Create a career assessment' })
  @ApiResponse({ status: 201, description: 'Career assessment created successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  createCareerAssessment(
    @Request() req: AuthenticatedRequest,
    @Body() data: CreateCareerAssessmentDto,
  ) {
    return this.secondaryService.createCareerAssessment(req.user.sub, data);
  }

  @Post('secondary/prefect-duty-roster')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Assign a prefect duty' })
  @ApiResponse({ status: 201, description: 'Prefect duty assigned successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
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
  @ApiOperation({ summary: 'Get student subject registrations' })
  @ApiResponse({ status: 200, description: 'Subject registrations returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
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
  @ApiOperation({ summary: 'Register for a subject combination' })
  @ApiResponse({ status: 201, description: 'Subject combination registered successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  registerSubjectCombination(
    @Request() req: AuthenticatedRequest,
    @Body() data: RegisterSubjectCombinationDto,
  ) {
    return this.secondaryService.registerSubjectCombination(req.user.sub, data);
  }

  @Delete('secondary/course-registrations')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT)
  @ApiOperation({ summary: 'Withdraw from a subject combination' })
  @ApiResponse({ status: 200, description: 'Subject combination withdrawn successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  withdrawSubjectCombination(
    @Request() req: AuthenticatedRequest,
    @Body() data: WithdrawSubjectCombinationDto,
  ) {
    return this.secondaryService.withdrawSubjectCombination(req.user.sub, data);
  }
}

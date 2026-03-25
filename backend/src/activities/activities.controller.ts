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
  Req,
  ParseUUIDPipe,
  BadRequestException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Request } from 'express';
import { ActivitiesService } from './activities.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  CreateActivityDto,
  UpdateActivityDto,
  ActivitiesQueryDto,
  EnrollStudentDto,
  UpdateParticipationDto,
  ParticipationQueryDto,
  CreateSessionDto,
  UpdateSessionDto,
  CancelSessionDto,
  RecordSessionAttendanceDto,
  SessionsQueryDto,
  CreateHouseDto,
  UpdateHouseDto,
  AssignStudentToHouseDto,
  AwardHousePointsDto,
  CreateSportsTeamDto,
  CreateSportsEventDto,
  UpdateSportsEventDto,
  SportsEventsQueryDto,
} from './dto/activities.dto';

@ApiTags('Activities')
@ApiBearerAuth('supabase-jwt')
@Controller('activities')
@UseGuards(SupabaseGuard, RolesGuard)
export class ActivitiesController {
  constructor(private readonly activitiesService: ActivitiesService) {}

  // ========== ACTIVITIES ==========

  @Post()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Create an extracurricular activity' })
  @ApiResponse({ status: 201, description: 'Activity created' })
  createActivity(@Body() dto: CreateActivityDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
    return this.activitiesService.createActivity({ ...dto, tenant_id: tenantId } as any);
  }

  @Get()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.STUDENT, UserRole.PARENT)
  @ApiOperation({ summary: 'List activities with optional filters' })
  @ApiResponse({ status: 200, description: 'Activity list' })
  findAllActivities(@Req() req: Request, @Query() query: ActivitiesQueryDto) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.findAllActivities(tenantId, query);
  }

  @Get(':id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.STUDENT)
  @ApiOperation({ summary: 'Get activity by ID' })
  @ApiParam({ name: 'id', format: 'uuid' })
  findActivity(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.findActivityById(id, tenantId);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Update an activity' })
  @ApiParam({ name: 'id', format: 'uuid' })
  updateActivity(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateActivityDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.updateActivity(id, tenantId, dto as any);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete an activity' })
  @ApiParam({ name: 'id', format: 'uuid' })
  deleteActivity(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.deleteActivity(id, tenantId);
  }

  // ========== PARTICIPATION ==========

  @Post(':activityId/enroll')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Enroll a student in an activity' })
  @ApiParam({ name: 'activityId', format: 'uuid' })
  enrollStudent(
    @Param('activityId', ParseUUIDPipe) activityId: string,
    @Body() dto: EnrollStudentDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.enrollStudent({ ...dto, activityId, tenantId });
  }

  @Delete('participation/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Remove a student from an activity' })
  @ApiParam({ name: 'id', format: 'uuid' })
  unenrollStudent(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.unenrollStudent(id, tenantId);
  }

  @Patch('participation/:id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Update participation details (role, status)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  updateParticipation(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateParticipationDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.updateParticipation(id, tenantId, dto as any);
  }

  @Get('participation/list')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'List participation records with filters' })
  findParticipation(@Req() req: Request, @Query() query: ParticipationQueryDto) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.findParticipation(tenantId, query);
  }

  // ========== SESSIONS ==========

  @Post(':activityId/sessions')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Create a session for an activity' })
  @ApiParam({ name: 'activityId', format: 'uuid' })
  createSession(
    @Param('activityId', ParseUUIDPipe) activityId: string,
    @Body() dto: CreateSessionDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
    return this.activitiesService.createSession({
      ...dto,
      activity_id: activityId,
      tenant_id: tenantId,
    } as any);
  }

  @Get('sessions/list')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.STUDENT)
  @ApiOperation({ summary: 'List activity sessions with optional filters' })
  findSessions(@Req() req: Request, @Query() query: SessionsQueryDto) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.findSessions(tenantId, {
      activityId: query.activityId,
      fromDate: query.fromDate ? new Date(query.fromDate) : undefined,
      toDate: query.toDate ? new Date(query.toDate) : undefined,
      upcoming: query.upcoming === 'true',
    });
  }

  @Patch('sessions/:id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Update a session' })
  @ApiParam({ name: 'id', format: 'uuid' })
  updateSession(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateSessionDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.updateSession(id, tenantId, dto as any);
  }

  @Post('sessions/:id/cancel')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Cancel a session with reason' })
  @ApiParam({ name: 'id', format: 'uuid' })
  cancelSession(@Param('id', ParseUUIDPipe) id: string, @Body() dto: CancelSessionDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.cancelSession(id, tenantId, dto.reason);
  }

  @Post('sessions/:id/attendance')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Record attendance for a session' })
  @ApiParam({ name: 'id', format: 'uuid' })
  recordSessionAttendance(@Param('id', ParseUUIDPipe) id: string, @Body() dto: RecordSessionAttendanceDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.recordSessionAttendance(id, tenantId, dto.attendees);
  }

  // ========== HOUSES ==========

  @Get('houses/list')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.STUDENT)
  @ApiOperation({ summary: 'List all houses' })
  findHouses(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.findHouses(tenantId);
  }

  @Post('houses')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Create a house' })
  createHouse(@Body() dto: CreateHouseDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
    return this.activitiesService.createHouse({ ...dto, tenant_id: tenantId } as any);
  }

  @Patch('houses/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Update a house' })
  @ApiParam({ name: 'id', format: 'uuid' })
  updateHouse(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateHouseDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.updateHouse(id, tenantId, dto as any);
  }

  @Post('houses/assign')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Assign a student to a house for an academic year' })
  assignStudentToHouse(@Body() dto: AssignStudentToHouseDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.assignStudentToHouse({ ...dto, tenantId });
  }

  // ========== HOUSE POINTS ==========

  @Post('houses/:houseId/points')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Award points to a house' })
  @ApiParam({ name: 'houseId', format: 'uuid' })
  awardHousePoints(
    @Param('houseId', ParseUUIDPipe) houseId: string,
    @Body() dto: AwardHousePointsDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    const awardedBy = req.user?.sub ?? '';
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
    return this.activitiesService.awardHousePoints({
      house_id: houseId,
      student_id: dto.studentId,
      points: dto.points,
      reason: dto.reason,
      category: dto.category,
      awarded_by: awardedBy,
      tenant_id: tenantId,
    });
  }

  @Post('houses/:houseId/deduct')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Deduct points from a house' })
  @ApiParam({ name: 'houseId', format: 'uuid' })
  deductHousePoints(
    @Param('houseId', ParseUUIDPipe) houseId: string,
    @Body() dto: AwardHousePointsDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    const awardedBy = req.user?.sub ?? '';
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
    return this.activitiesService.deductHousePoints({
      house_id: houseId,
      student_id: dto.studentId,
      points: dto.points,
      reason: dto.reason,
      category: dto.category,
      awarded_by: awardedBy,
      tenant_id: tenantId,
    });
  }

  @Get('houses/leaderboard')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.STUDENT, UserRole.PARENT)
  @ApiOperation({ summary: 'Get house points leaderboard' })
  getLeaderboard(@Req() req: Request, @Query('academicYearId') academicYearId?: string) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.getHousePointsLeaderboard(tenantId, academicYearId);
  }

  @Get('houses/:houseId/points-history')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get points history for a house' })
  @ApiParam({ name: 'houseId', format: 'uuid' })
  getPointsHistory(@Param('houseId', ParseUUIDPipe) houseId: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.getHousePointsHistory(houseId, tenantId);
  }

  // ========== STUDENT ACTIVITIES ==========

  @Get('students/:studentId')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.STUDENT, UserRole.PARENT)
  @ApiOperation({ summary: 'Get all activities for a specific student' })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  getStudentActivities(@Param('studentId', ParseUUIDPipe) studentId: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.getStudentActivities(studentId, tenantId);
  }

  // ========== STATS ==========

  @Get('stats/overview')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Get activities statistics overview' })
  getStats(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.getActivitiesStats(tenantId);
  }

  // ========== SPORTS ==========

  @Get('sports/stats')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get sports statistics' })
  getSportsStats(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.getSportsStats(tenantId);
  }

  @Get('sports/teams')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'List sports teams' })
  getSportsTeams(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.getSportsTeams(tenantId);
  }

  @Post('sports/teams')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Create a sports team' })
  createSportsTeam(@Body() dto: CreateSportsTeamDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.createSportsTeam(tenantId, dto);
  }

  @Get('sports/events')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.STUDENT)
  @ApiOperation({ summary: 'List sports events' })
  getSportsEvents(@Req() req: Request, @Query() query: SportsEventsQueryDto) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.getSportsEvents(tenantId, {
      upcoming: query.upcoming === 'true',
      limit: query.limit ? parseInt(query.limit, 10) : 15,
    });
  }

  @Post('sports/events')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Create a sports event' })
  createSportsEvent(@Body() dto: CreateSportsEventDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.createSportsEvent(tenantId, dto);
  }

  @Patch('sports/events/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Update a sports event result/score' })
  @ApiParam({ name: 'id', format: 'uuid' })
  updateSportsEvent(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateSportsEventDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.updateSportsEvent(id, tenantId, dto);
  }
}

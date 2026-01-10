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
} from '@nestjs/common';
import { Request } from 'express';
import { ActivitiesService } from './activities.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { Prisma } from '@prisma/client';

@Controller('activities')
@UseGuards(SupabaseGuard, RolesGuard)
export class ActivitiesController {
  constructor(private readonly activitiesService: ActivitiesService) {}

  // ========== ACTIVITIES ==========
  @Post()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  createActivity(
    @Body() data: Prisma.extra_curricular_activitiesUncheckedCreateInput,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new Error('Tenant ID is required');
    return this.activitiesService.createActivity({
      ...data,
      tenant_id: tenantId,
    });
  }

  @Get()
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.STUDENT,
    UserRole.PARENT,
  )
  findAllActivities(
    @Req() req: Request,
    @Query('category') category?: string,
    @Query('status') status?: string,
    @Query('search') search?: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.findAllActivities(tenantId, {
      category,
      status,
      search,
    });
  }

  @Get(':id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.STUDENT)
  findActivity(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.findActivityById(id, tenantId);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  updateActivity(
    @Param('id') id: string,
    @Body() data: Prisma.extra_curricular_activitiesUncheckedUpdateInput,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.updateActivity(id, tenantId, data);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  deleteActivity(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.deleteActivity(id, tenantId);
  }

  // ========== PARTICIPATION ==========
  @Post(':activityId/enroll')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  enrollStudent(
    @Param('activityId') activityId: string,
    @Body() data: { studentId: string; role?: string },
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.enrollStudent({
      ...data,
      activityId,
      tenantId,
    });
  }

  @Delete('participation/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  unenrollStudent(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.unenrollStudent(id, tenantId);
  }

  @Patch('participation/:id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  updateParticipation(
    @Param('id') id: string,
    @Body() data: Prisma.activity_participationUncheckedUpdateInput,
  ) {
    return this.activitiesService.updateParticipation(id, data);
  }

  @Get('participation/list')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  findParticipation(
    @Req() req: Request,
    @Query('activityId') activityId?: string,
    @Query('studentId') studentId?: string,
    @Query('status') status?: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.findParticipation(tenantId, {
      activityId,
      studentId,
      status,
    });
  }

  // ========== SESSIONS ==========
  @Post(':activityId/sessions')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  createSession(
    @Param('activityId') activityId: string,
    @Body() data: Prisma.activity_sessionsUncheckedCreateInput,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new Error('Tenant ID is required');
    return this.activitiesService.createSession({
      ...data,
      activity_id: activityId,
      tenant_id: tenantId,
    });
  }

  @Get('sessions/list')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.STUDENT)
  findSessions(
    @Req() req: Request,
    @Query('activityId') activityId?: string,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
    @Query('upcoming') upcoming?: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.findSessions(tenantId, {
      activityId,
      fromDate: fromDate ? new Date(fromDate) : undefined,
      toDate: toDate ? new Date(toDate) : undefined,
      upcoming: upcoming === 'true',
    });
  }

  @Patch('sessions/:id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  updateSession(
    @Param('id') id: string,
    @Body() data: Prisma.activity_sessionsUncheckedUpdateInput,
  ) {
    return this.activitiesService.updateSession(id, data);
  }

  @Post('sessions/:id/cancel')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  cancelSession(@Param('id') id: string, @Body() data: { reason: string }) {
    return this.activitiesService.cancelSession(id, data.reason);
  }

  @Post('sessions/:id/attendance')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  recordSessionAttendance(
    @Param('id') id: string,
    @Body() data: { attendees: { studentId: string; present: boolean }[] },
  ) {
    return this.activitiesService.recordSessionAttendance(id, data.attendees);
  }

  // ========== HOUSES ==========
  @Get('houses/list')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.STUDENT)
  findHouses(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.findHouses(tenantId);
  }

  @Post('houses')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  createHouse(
    @Body() data: Prisma.housesUncheckedCreateInput,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new Error('Tenant ID is required');
    return this.activitiesService.createHouse({ ...data, tenant_id: tenantId });
  }

  @Patch('houses/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  updateHouse(
    @Param('id') id: string,
    @Body() data: Prisma.housesUncheckedUpdateInput,
  ) {
    return this.activitiesService.updateHouse(id, data);
  }

  @Post('houses/assign')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  assignStudentToHouse(
    @Body()
    data: { studentId: string; houseId: string; academicYearId: string },
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.assignStudentToHouse({ ...data, tenantId });
  }

  // ========== HOUSE POINTS ==========
  @Post('houses/:houseId/points')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  awardHousePoints(
    @Param('houseId') houseId: string,
    @Body()
    data: {
      studentId?: string;
      points: number;
      reason: string;
      category?: string;
    },
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    const awardedBy = req.user?.sub ?? '';
    if (!tenantId) throw new Error('Tenant ID is required');
    return this.activitiesService.awardHousePoints({
      house_id: houseId,
      student_id: data.studentId,
      points: data.points,
      reason: data.reason,
      category: data.category,
      awarded_by: awardedBy,
      tenant_id: tenantId,
    });
  }

  @Post('houses/:houseId/deduct')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  deductHousePoints(
    @Param('houseId') houseId: string,
    @Body()
    data: {
      studentId?: string;
      points: number;
      reason: string;
      category?: string;
    },
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    const awardedBy = req.user?.sub ?? '';
    if (!tenantId) throw new Error('Tenant ID is required');
    return this.activitiesService.deductHousePoints({
      house_id: houseId,
      student_id: data.studentId,
      points: data.points,
      reason: data.reason,
      category: data.category,
      awarded_by: awardedBy,
      tenant_id: tenantId,
    });
  }

  @Get('houses/leaderboard')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.STUDENT,
    UserRole.PARENT,
  )
  getLeaderboard(
    @Req() req: Request,
    @Query('academicYearId') academicYearId?: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.getHousePointsLeaderboard(
      tenantId,
      academicYearId,
    );
  }

  @Get('houses/:houseId/points-history')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  getPointsHistory(@Param('houseId') houseId: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.getHousePointsHistory(houseId, tenantId);
  }

  // ========== STUDENT ACTIVITIES ==========
  @Get('students/:studentId')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.STUDENT,
    UserRole.PARENT,
  )
  getStudentActivities(
    @Param('studentId') studentId: string,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.getStudentActivities(studentId, tenantId);
  }

  // ========== STATS ==========
  @Get('stats/overview')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  getStats(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.getActivitiesStats(tenantId);
  }

  // ========== SPORTS TEAMS ==========
  @Get('sports/stats')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  getSportsStats(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.getSportsStats(tenantId);
  }

  @Get('sports/teams')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  getSportsTeams(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.getSportsTeams(tenantId);
  }

  @Post('sports/teams')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  createSportsTeam(
    @Body()
    data: { name: string; sport: string; category?: string; coach_id?: string },
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.createSportsTeam(tenantId, data);
  }

  // ========== SPORTS EVENTS ==========
  @Get('sports/events')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.STUDENT)
  getSportsEvents(
    @Req() req: Request,
    @Query('upcoming') upcoming?: string,
    @Query('limit') limit?: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.getSportsEvents(tenantId, {
      upcoming: upcoming === 'true',
      limit: limit ? parseInt(limit, 10) : 15,
    });
  }

  @Post('sports/events')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  createSportsEvent(
    @Body()
    data: {
      name: string;
      sport: string;
      opponent?: string;
      location?: string;
      event_date: string;
      notes?: string;
    },
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.createSportsEvent(tenantId, data);
  }

  @Patch('sports/events/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  updateSportsEvent(
    @Param('id') id: string,
    @Body()
    data: { result?: string; score?: string },
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.updateSportsEvent(id, tenantId, data);
  }
}

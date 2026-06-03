import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
  ParseUUIDPipe,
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
import { ActivitiesSportsFacadeService } from './activities-sports-facade.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  CreateSportsTeamDto,
  CreateSportsEventDto,
  UpdateSportsEventDto,
  SportsEventsQueryDto,
} from './dto/activities.dto';

@ApiTags('Activities')
@ApiBearerAuth('supabase-jwt')
@Controller('activities')
@UseGuards(SupabaseGuard, RolesGuard)
export class ActivitiesSportsController {
  constructor(
    private readonly activitiesService: ActivitiesService,
    private readonly sportsFacade: ActivitiesSportsFacadeService,
  ) {}

  // ========== STUDENT ACTIVITIES ==========

  @Get('students/:studentId')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.STUDENT,
    UserRole.PARENT,
  )
  @ApiOperation({ summary: 'Get all activities for a specific student' })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'List of student activities' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Student not found' })
  getStudentActivities(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.getStudentActivities(studentId, tenantId);
  }

  // ========== STATS ==========

  @Get('stats/overview')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Get activities statistics overview' })
  @ApiResponse({ status: 200, description: 'Activities statistics' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getStats(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.getActivitiesStats(tenantId);
  }

  // ========== SPORTS ==========

  @Get('sports/stats')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get sports statistics' })
  @ApiResponse({ status: 200, description: 'Sports statistics' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getSportsStats(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.sportsFacade.getSportsStats(tenantId);
  }

  @Get('sports/teams')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'List sports teams' })
  @ApiResponse({ status: 200, description: 'List of sports teams' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getSportsTeams(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.sportsFacade.getSportsTeams(tenantId);
  }

  @Post('sports/teams')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Create a sports team' })
  @ApiResponse({ status: 201, description: 'Sports team created' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  createSportsTeam(@Body() dto: CreateSportsTeamDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.sportsFacade.createSportsTeam(tenantId, dto);
  }

  @Get('sports/events')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.STUDENT)
  @ApiOperation({ summary: 'List sports events' })
  @ApiResponse({ status: 200, description: 'List of sports events' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getSportsEvents(@Req() req: Request, @Query() query: SportsEventsQueryDto) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.sportsFacade.getSportsEvents(tenantId, {
      upcoming: query.upcoming === 'true',
      limit: query.limit ? parseInt(query.limit, 10) : 15,
    });
  }

  @Post('sports/events')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Create a sports event' })
  @ApiResponse({ status: 201, description: 'Sports event created' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  createSportsEvent(@Body() dto: CreateSportsEventDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.sportsFacade.createSportsEvent(tenantId, dto);
  }

  @Patch('sports/events/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Update a sports event result/score' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Sports event updated' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Sports event not found' })
  updateSportsEvent(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSportsEventDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.sportsFacade.updateSportsEvent(id, tenantId, dto);
  }
}

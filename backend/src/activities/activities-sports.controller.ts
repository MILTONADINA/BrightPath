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
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import {
  ACTIVITIES_MANAGER_ROLES,
  ACTIVITIES_OPERATOR_ROLES,
} from './activities-access';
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
  @Get('students/:studentId')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.STUDENT,
    UserRole.PARENT,
    UserRole.SENIOR_MASTER,
    UserRole.GAMES_MASTER,
  )
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: 'Get all activities for a specific student' })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'List of student activities' })
  @ApiResponse({ status: 403, description: 'Parent not linked' })
  getStudentActivities(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.getStudentActivities(studentId, tenantId);
  }

  // ========== STATS ==========
  @Get('stats/overview')
  @Roles(...ACTIVITIES_MANAGER_ROLES)
  @ApiOperation({ summary: 'Get activities statistics overview' })
  @ApiResponse({ status: 200, description: 'Activities statistics' })
  getStats(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.getActivitiesStats(tenantId);
  }

  // ========== SPORTS ==========
  @Get('sports/stats')
  @Roles(...ACTIVITIES_OPERATOR_ROLES)
  @ApiOperation({ summary: 'Get sports statistics' })
  @ApiResponse({ status: 200, description: 'Sports statistics' })
  getSportsStats(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.sportsFacade.getSportsStats(tenantId);
  }

  @Get('sports/teams')
  @Roles(...ACTIVITIES_OPERATOR_ROLES)
  @ApiOperation({ summary: 'List sports teams' })
  @ApiResponse({ status: 200, description: 'List of sports teams' })
  getSportsTeams(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.sportsFacade.getSportsTeams(tenantId);
  }

  @Post('sports/teams')
  @Roles(...ACTIVITIES_MANAGER_ROLES)
  @ApiOperation({ summary: 'Create a sports team' })
  @ApiResponse({ status: 201, description: 'Sports team created' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  createSportsTeam(@Body() dto: CreateSportsTeamDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.sportsFacade.createSportsTeam(tenantId, dto);
  }

  @Get('sports/events')
  @Roles(...ACTIVITIES_OPERATOR_ROLES, UserRole.STUDENT)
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
  @Roles(...ACTIVITIES_OPERATOR_ROLES)
  @ApiOperation({ summary: 'Create a sports event' })
  @ApiResponse({ status: 201, description: 'Sports event created' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  createSportsEvent(@Body() dto: CreateSportsEventDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.sportsFacade.createSportsEvent(tenantId, dto);
  }

  @Patch('sports/events/:id')
  @Roles(...ACTIVITIES_OPERATOR_ROLES)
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

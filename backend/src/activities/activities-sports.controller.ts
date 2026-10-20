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
  ApiParam,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { ActivitiesService } from './activities.service';
import { ActivitiesSportsFacadeService } from './activities-sports-facade.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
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
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
@ApiTags('Activities')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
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
  getStudentActivities(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.activitiesService.getStudentActivities(
      studentId,
      tenantId,
      requireActorId(req.user?.sub),
    );
  }
  @Get('stats/overview')
  @Roles(...ACTIVITIES_MANAGER_ROLES)
  @ApiOperation({ summary: 'Get activities statistics overview' })
  getStats(@Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.activitiesService.getActivitiesStats(
      tenantId,
      requireActorId(req.user?.sub),
    );
  }
  @Get('sports/stats')
  @Roles(...ACTIVITIES_OPERATOR_ROLES)
  @ApiOperation({ summary: 'Get sports statistics' })
  getSportsStats(@Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.sportsFacade.getSportsStats(tenantId);
  }

  @Get('sports/teams')
  @Roles(...ACTIVITIES_OPERATOR_ROLES)
  @ApiOperation({ summary: 'List sports teams' })
  getSportsTeams(@Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.sportsFacade.getSportsTeams(tenantId);
  }

  @Post('sports/teams')
  @Roles(...ACTIVITIES_MANAGER_ROLES)
  @ApiOperation({ summary: 'Create a sports team' })
  createSportsTeam(
    @Body() dto: CreateSportsTeamDto,
    @Req() req: RoleScopedRequest,
  ) {
    assertTenantWideOrganizationScope(req.organizationScope);
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.sportsFacade.createSportsTeam(tenantId, dto);
  }

  @Get('sports/events')
  @Roles(...ACTIVITIES_OPERATOR_ROLES, UserRole.STUDENT)
  @ApiOperation({ summary: 'List sports events' })
  getSportsEvents(@Req() req: Request, @Query() query: SportsEventsQueryDto) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.sportsFacade.getSportsEvents(tenantId, {
      upcoming: query.upcoming === 'true',
      limit: query.limit ? parseInt(query.limit, 10) : 15,
    });
  }

  @Post('sports/events')
  @Roles(...ACTIVITIES_OPERATOR_ROLES)
  @ApiOperation({ summary: 'Create a sports event' })
  createSportsEvent(
    @Body() dto: CreateSportsEventDto,
    @Req() req: RoleScopedRequest,
  ) {
    assertTenantWideOrganizationScope(req.organizationScope);
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.sportsFacade.createSportsEvent(tenantId, dto);
  }

  @Patch('sports/events/:id')
  @Roles(...ACTIVITIES_OPERATOR_ROLES)
  @ApiOperation({ summary: 'Update a sports event result/score' })
  @ApiParam({ name: 'id', format: 'uuid' })
  updateSportsEvent(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSportsEventDto,
    @Req() req: RoleScopedRequest,
  ) {
    assertTenantWideOrganizationScope(req.organizationScope);
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.sportsFacade.updateSportsEvent(id, tenantId, dto);
  }
}

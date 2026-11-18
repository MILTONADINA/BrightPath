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
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { ActivitiesService } from './activities.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { ACTIVITIES_OPERATOR_ROLES } from './activities-access';
import {
  CreateSessionDto,
  UpdateSessionDto,
  SessionsQueryDto,
} from './dto/activities.dto';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import { sessionsListFilters } from './activities-sessions.helpers';
import { EffectCardinality } from './activities-operations';

@ApiTags('Activities')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('activities')
@EffectCardinality('ZERO_OR_ONE')
@UseGuards(SupabaseGuard, RolesGuard)
export class ActivitiesSessionsController {
  constructor(private readonly activitiesService: ActivitiesService) {}

  @Post(':activityId/sessions')
  @Roles(...ACTIVITIES_OPERATOR_ROLES)
  @ApiOperation({ summary: 'Create a session for an activity' })
  @ApiParam({ name: 'activityId', format: 'uuid' })
  @ApiResponse({ status: 201, description: 'Session created' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  createSession(
    @Param('activityId', ParseUUIDPipe) activityId: string,
    @Body() dto: CreateSessionDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.activitiesService.createSession(
      {
        ...dto,
        activity_id: activityId,
        tenant_id: tenantId,
      },
      requireActorId(req.user?.sub),
    );
  }

  @Get('sessions/list')
  @Roles(...ACTIVITIES_OPERATOR_ROLES)
  @ApiOperation({ summary: 'List activity sessions with optional filters' })
  @ApiResponse({ status: 200, description: 'List of sessions' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  findSessions(@Req() req: Request, @Query() query: SessionsQueryDto) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.activitiesService.findSessions(
      tenantId,
      requireActorId(req.user?.sub),
      sessionsListFilters(query),
    );
  }

  @Patch('sessions/:id')
  @Roles(...ACTIVITIES_OPERATOR_ROLES)
  @ApiOperation({ summary: 'Update a session' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Session updated' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Session not found' })
  updateSession(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSessionDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.activitiesService.updateSession(
      id,
      tenantId,
      requireActorId(req.user?.sub),
      dto,
    );
  }
}

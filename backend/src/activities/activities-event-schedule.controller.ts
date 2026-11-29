import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import { ActivityOperation, EffectCardinality } from './activities-operations';
import { ActivityOperationGuard } from './activities-operation.guard';
import { ActivitiesLeafScopeService } from './activities-leaf-scope.service';
import { ActivitiesEventsService } from './activities-events.service';
import { ChangeEventDto, ScheduleEventDto } from './dto/activity-records.dto';
import { ActivityEventVersionViewDto } from './dto/activity-records-response.dto';

/**
 * BP-ACTIVITY-EVENT-SCHEDULE-001 routes (feature 03, API Requirements). Split
 * from ActivitiesRecordsController to keep that controller under the 150-line
 * cap. Route paths, guards and roles are unchanged.
 */
@ApiTags('Activities')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@ApiNotFoundResponse({
  description:
    'Not found, or RELEASE.OPERATION.DISABLED when the release profile does not admit the operation',
})
@Controller('activities')
@EffectCardinality('ZERO_OR_ONE')
@UseGuards(SupabaseGuard, ActivityOperationGuard)
export class ActivitiesEventScheduleController {
  constructor(
    private readonly scope: ActivitiesLeafScopeService,
    private readonly events: ActivitiesEventsService,
  ) {}

  @Post(':activityId/events')
  @ActivityOperation('ACTIVITY_EVENT_SCHEDULE')
  @ApiOperation({
    summary:
      'Schedule an event (creates no enrolment, transport, consent or publication)',
  })
  @ApiParam({ name: 'activityId', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: ActivityEventVersionViewDto,
    description: 'Event scheduled at version 1',
  })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  async schedule(
    @Param('activityId', ParseUUIDPipe) activityId: string,
    @Body() dto: ScheduleEventDto,
    @Req() req: Request,
  ) {
    const actor = requireActorId(req.user?.sub);
    const scope = await this.scope.resolve(
      requireTenantId(req.user?.tenant_id),
      actor,
      'ACTIVITY_EVENT_SCHEDULE',
    );
    return this.events.scheduleEvent(scope, actor, activityId, dto);
  }

  @Put('events/:eventId')
  @ActivityOperation('ACTIVITY_EVENT_SCHEDULE')
  @ApiOperation({
    summary:
      'Change an event schedule from base_version (new immutable version)',
  })
  @ApiResponse({
    status: 200,
    type: ActivityEventVersionViewDto,
    description: 'New version recorded',
  })
  @ApiResponse({
    status: 409,
    description: 'ACTIVITY.EVENT.STALE_BASE_VERSION (prior version kept)',
  })
  async change(
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Body() dto: ChangeEventDto,
    @Req() req: Request,
  ) {
    const actor = requireActorId(req.user?.sub);
    const scope = await this.scope.resolve(
      requireTenantId(req.user?.tenant_id),
      actor,
      'ACTIVITY_EVENT_SCHEDULE',
    );
    return this.events.changeEvent(scope, actor, eventId, dto);
  }
}

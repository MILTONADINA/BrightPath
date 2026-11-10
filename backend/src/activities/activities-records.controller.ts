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
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import { ACTIVITIES_OPERATOR_ROLES } from './activities-access';
import { ActivityOperation } from './activities-operations';
import { ActivityOperationGuard } from './activities-operation.guard';
import { ActivitiesLeafScopeService } from './activities-leaf-scope.service';
import { ActivitiesRecordsService } from './activities-records.service';
import { ActivitiesEventsService } from './activities-events.service';
import {
  ChangeEventDto,
  EnrolParticipationDto,
  ScheduleEventDto,
} from './dto/activity-records.dto';

/** BP-ACTIVITY-PARTICIPATION-RECORD-001 and BP-ACTIVITY-EVENT-SCHEDULE-001 routes (feature 03, API Requirements). */
@ApiTags('Activities')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@ApiNotFoundResponse({
  description:
    'Not found, or RELEASE.OPERATION.DISABLED when the release profile does not admit the operation',
})
@Controller('activities')
@UseGuards(SupabaseGuard, RolesGuard, ActivityOperationGuard)
@Roles(...ACTIVITIES_OPERATOR_ROLES)
export class ActivitiesRecordsController {
  constructor(
    private readonly scope: ActivitiesLeafScopeService,
    private readonly records: ActivitiesRecordsService,
    private readonly events: ActivitiesEventsService,
  ) {}

  @Post(':activityId/participations')
  @ActivityOperation('ACTIVITY_PARTICIPATION_RECORD')
  @ApiOperation({
    summary: 'Record one consented participation (replay-safe on intent_id)',
  })
  @ApiParam({ name: 'activityId', format: 'uuid' })
  @ApiResponse({ status: 201, description: 'Participation recorded' })
  @ApiResponse({
    status: 422,
    description:
      'ACTIVITY.PARTICIPATION.CONSENT_MISSING | CUSTODY_UNRESOLVED | NOT_ELIGIBLE',
  })
  @ApiResponse({
    status: 409,
    description: 'ACTIVITY.INTENT.CONFLICT or already enrolled',
  })
  async enrol(
    @Param('activityId', ParseUUIDPipe) activityId: string,
    @Body() dto: EnrolParticipationDto,
    @Req() req: Request,
  ) {
    const actor = requireActorId(req.user?.sub);
    const scope = await this.scope.resolve(
      requireTenantId(req.user?.tenant_id),
      actor,
    );
    return this.records.enrolLearner(scope, actor, activityId, dto);
  }

  @Post('participations/:id/withdraw')
  @ActivityOperation('ACTIVITY_PARTICIPATION_WITHDRAW')
  @ApiOperation({
    summary:
      'Withdraw a participation (no conduct or ability judgment is created)',
  })
  @ApiResponse({ status: 201, description: 'Participation withdrawn' })
  @ApiResponse({ status: 409, description: 'Already withdrawn' })
  async withdraw(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const actor = requireActorId(req.user?.sub);
    const scope = await this.scope.resolve(
      requireTenantId(req.user?.tenant_id),
      actor,
    );
    return this.records.withdrawParticipation(scope, actor, id);
  }

  @Post(':activityId/events')
  @ActivityOperation('ACTIVITY_EVENT_SCHEDULE')
  @ApiOperation({
    summary:
      'Schedule an event (creates no enrolment, transport, consent or publication)',
  })
  @ApiParam({ name: 'activityId', format: 'uuid' })
  @ApiResponse({ status: 201, description: 'Event scheduled at version 1' })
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
    );
    return this.events.scheduleEvent(scope, actor, activityId, dto);
  }

  @Put('events/:eventId')
  @ActivityOperation('ACTIVITY_EVENT_SCHEDULE')
  @ApiOperation({
    summary:
      'Change an event schedule from base_version (new immutable version)',
  })
  @ApiResponse({ status: 200, description: 'New version recorded' })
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
    );
    return this.events.changeEvent(scope, actor, eventId, dto);
  }
}

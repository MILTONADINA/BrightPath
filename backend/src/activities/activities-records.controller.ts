import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Post,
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
import { ActivitiesRecordsService } from './activities-records.service';
import {
  EnrolParticipationDto,
  WithdrawParticipationDto,
} from './dto/activity-records.dto';
import { ActivityParticipationRecordDto } from './dto/activity-records-response.dto';

/**
 * BP-ACTIVITY-PARTICIPATION-RECORD-001 routes (feature 03, API Requirements).
 * Event schedule routes live in ActivitiesEventScheduleController.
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
export class ActivitiesRecordsController {
  constructor(
    private readonly scope: ActivitiesLeafScopeService,
    private readonly records: ActivitiesRecordsService,
  ) {}

  @Post(':activityId/participations')
  @ActivityOperation('ACTIVITY_PARTICIPATION_RECORD')
  @ApiOperation({
    summary: 'Record one consented participation (replay-safe on intent_id)',
  })
  @ApiParam({ name: 'activityId', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: ActivityParticipationRecordDto,
    description: 'Participation recorded',
  })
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
      'ACTIVITY_PARTICIPATION_RECORD',
    );
    return this.records.enrolLearner(scope, actor, activityId, dto);
  }

  @Post('participations/:id/withdraw')
  @ActivityOperation('ACTIVITY_PARTICIPATION_WITHDRAW')
  @ApiOperation({
    summary:
      'Withdraw a participation (no conduct or ability judgment is created)',
  })
  @ApiResponse({
    status: 201,
    type: ActivityParticipationRecordDto,
    description: 'Participation withdrawn (or the same-intent replay)',
  })
  @ApiResponse({ status: 409, description: 'Already withdrawn' })
  async withdraw(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: WithdrawParticipationDto,
    @Req() req: Request,
  ) {
    const actor = requireActorId(req.user?.sub);
    const scope = await this.scope.resolve(
      requireTenantId(req.user?.tenant_id),
      actor,
      'ACTIVITY_PARTICIPATION_WITHDRAW',
    );
    return this.records.withdrawParticipation(scope, actor, id, dto.intent_id);
  }
}

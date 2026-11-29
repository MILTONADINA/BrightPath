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
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import { ActivityOperation, EffectCardinality } from './activities-operations';
import { ActivityOperationGuard } from './activities-operation.guard';
import { ActivitiesLeafScopeService } from './activities-leaf-scope.service';
import { ActivitiesResultsService } from './activities-results.service';
import { ActivitiesResultCorrectionService } from './activities-result-correction.service';
import {
  ActivityCorrectResultDto,
  RecordResultDto,
} from './dto/activity-records.dto';
import {
  ActivityResultCorrectionViewDto,
  ActivityResultRecordViewDto,
} from './dto/activity-records-response.dto';

/** BP-ACTIVITY-ACHIEVEMENT-RECORD-001 routes (FR-004). Recording a result publishes nothing. */
@ApiTags('Activities')
@ApiBearerAuth('supabase-jwt')
@ApiForbiddenResponse({
  description: 'ACTIVITY.CAPABILITY.NOT_GRANTED (no grant for the caller)',
})
@Controller('activities')
@EffectCardinality('ZERO_OR_ONE')
@UseGuards(SupabaseGuard, ActivityOperationGuard)
export class ActivitiesResultsController {
  constructor(
    private readonly scope: ActivitiesLeafScopeService,
    private readonly results: ActivitiesResultsService,
    private readonly corrections: ActivitiesResultCorrectionService,
  ) {}

  @Post('events/:eventId/results')
  @ActivityOperation('ACTIVITY_RESULT_RECORD')
  @ApiOperation({
    summary: 'Record a private result (recognition stays WITHHELD)',
  })
  @ApiParam({ name: 'eventId', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: ActivityResultRecordViewDto,
    description: 'Result recorded at version 1',
  })
  @ApiResponse({ status: 422, description: 'ACTIVITY.RESULT.NOT_PARTICIPANT' })
  async recordResult(
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Body() dto: RecordResultDto,
    @Req() req: Request,
  ) {
    const actor = requireActorId(req.user?.sub);
    const scope = await this.scope.resolve(
      requireTenantId(req.user?.tenant_id),
      actor,
      'ACTIVITY_RESULT_RECORD',
    );
    return this.results.recordResult(scope, actor, eventId, dto);
  }

  @Post('results/:resultId/corrections')
  @ActivityOperation('ACTIVITY_RESULT_CORRECT')
  @ApiOperation({
    summary: 'Append a correction from base_version (prior versions kept)',
  })
  @ApiParam({ name: 'resultId', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: ActivityResultCorrectionViewDto,
    description:
      'Correction appended (a same-intent replay answers the same body)',
  })
  @ApiResponse({ status: 409, description: 'ACTIVITY.RESULT.STALE_SOURCE' })
  @ApiResponse({
    status: 403,
    description: 'ACTIVITY.RESULT.CORRECTOR_REQUIRED',
  })
  async correct(
    @Param('resultId', ParseUUIDPipe) resultId: string,
    @Body() dto: ActivityCorrectResultDto,
    @Req() req: Request,
  ) {
    const actor = requireActorId(req.user?.sub);
    const scope = await this.scope.resolve(
      requireTenantId(req.user?.tenant_id),
      actor,
      'ACTIVITY_RESULT_CORRECT',
    );
    return this.corrections.correctResult(scope, actor, resultId, dto);
  }
}

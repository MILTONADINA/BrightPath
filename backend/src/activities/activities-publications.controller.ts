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
import { ActivitiesRecognitionService } from './activities-recognition.service';
import { ActivitiesMediaService } from './activities-media.service';
import {
  PublishMediaDto,
  PublishRecognitionDto,
  WithdrawPublicationDto,
} from './dto/activity-records.dto';
import {
  ApiMediaPublishedCreated,
  ApiRecognitionPublishedCreated,
} from './activities-publications-docs.helper';

/**
 * BP-ACTIVITY-ACHIEVEMENT-RECORD-001, BP-ACTIVITY-RECOGNITION-PUBLISH-001 and
 * BP-ACTIVITY-MEDIA-PUBLISH-001 routes. Each operation is separately admitted
 * (FR-001) and never implies another: recording a result publishes nothing.
 */
@ApiTags('Activities')
@ApiBearerAuth('supabase-jwt')
@ApiForbiddenResponse({
  description: 'ACTIVITY.CAPABILITY.NOT_GRANTED (no grant for the caller)',
})
@Controller('activities')
@EffectCardinality('ZERO_OR_ONE')
@UseGuards(SupabaseGuard, ActivityOperationGuard)
export class ActivitiesPublicationsController {
  constructor(
    private readonly scope: ActivitiesLeafScopeService,
    private readonly recognition: ActivitiesRecognitionService,
    private readonly media: ActivitiesMediaService,
  ) {}

  @Post('results/:resultId/recognitions')
  @ActivityOperation('ACTIVITY_RECOGNITION_PUBLISH')
  @ApiOperation({
    summary: 'Publish a minimized recognition projection under current consent',
  })
  @ApiParam({ name: 'resultId', format: 'uuid' })
  @ApiRecognitionPublishedCreated()
  @ApiResponse({
    status: 422,
    description: 'ACTIVITY.PUBLICATION.CONSENT_REVOKED | AUDIENCE_WIDENED',
  })
  async publishRecognition(
    @Param('resultId', ParseUUIDPipe) resultId: string,
    @Body() dto: PublishRecognitionDto,
    @Req() req: Request,
  ) {
    const actor = requireActorId(req.user?.sub);
    const scope = await this.scope.resolve(
      requireTenantId(req.user?.tenant_id),
      actor,
      'ACTIVITY_RECOGNITION_PUBLISH',
    );
    return this.recognition.publish(scope, actor, resultId, dto);
  }

  @Post('recognitions/:id/withdraw')
  @ActivityOperation('ACTIVITY_RECOGNITION_WITHDRAW')
  @ApiOperation({
    summary: 'Withdraw a published recognition (result row unchanged)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 201, description: 'Recognition withdrawn' })
  @ApiResponse({ status: 409, description: 'Recognition is not published' })
  async withdrawRecognition(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: WithdrawPublicationDto,
    @Req() req: Request,
  ) {
    const actor = requireActorId(req.user?.sub);
    const scope = await this.scope.resolve(
      requireTenantId(req.user?.tenant_id),
      actor,
      'ACTIVITY_RECOGNITION_WITHDRAW',
    );
    return this.recognition.withdraw(scope, actor, id, dto);
  }

  @Post('media-publications')
  @ActivityOperation('ACTIVITY_MEDIA_PUBLISH')
  @ApiOperation({
    summary: 'Publish one media object under learner-purpose consent',
  })
  @ApiMediaPublishedCreated()
  @ApiResponse({
    status: 422,
    description:
      'ACTIVITY.MEDIA.SCAN_UNUSABLE | CONSENT_REVOKED | AUDIENCE_WIDENED',
  })
  async publishMedia(@Body() dto: PublishMediaDto, @Req() req: Request) {
    const actor = requireActorId(req.user?.sub);
    const scope = await this.scope.resolve(
      requireTenantId(req.user?.tenant_id),
      actor,
      'ACTIVITY_MEDIA_PUBLISH',
    );
    return this.media.publish(scope, actor, dto);
  }

  @Post('media-publications/:id/withdraw')
  @ActivityOperation('ACTIVITY_MEDIA_WITHDRAW')
  @ApiOperation({
    summary: 'Withdraw a media publication (private evidence retained)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 201, description: 'Media publication withdrawn' })
  async withdrawMedia(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: WithdrawPublicationDto,
    @Req() req: Request,
  ) {
    const actor = requireActorId(req.user?.sub);
    const scope = await this.scope.resolve(
      requireTenantId(req.user?.tenant_id),
      actor,
      'ACTIVITY_MEDIA_WITHDRAW',
    );
    return this.media.withdraw(scope, actor, id, dto.reason, dto.intent_id);
  }
}

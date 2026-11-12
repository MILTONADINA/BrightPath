import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query, Req, Res, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import {
  ApiBearerAuth,
  ApiHeader,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { requestActorId, requestTenantId } from '../common/request-identity';
import { LMS_JOURNEY_OPERATION } from './journey/lms-assignment-journey.operations';
import { LmsJourneyAdmissionGuard, LmsJourneyOperationRoute } from './journey/lms-assignment-journey-admission.guard';
import { idempotencyHeader, noStore, replayAware } from './journey/lms-assignment-journey-http.helper';
import { LmsAssignmentPublicationService } from './journey/lms-assignment-publication.service';
import { LmsAssignmentExtensionService } from './journey/lms-assignment-extension.service';
import { LmsAssignmentDeliveryRetry } from './journey/lms-assignment-delivery-retry.helper';
import {
  LmsAssignmentJourneyDeliveryRetryResultDto,
  LmsAssignmentJourneyRetryDeliveryDto,
  LmsAssignmentJourneyExtensionDto,
  LmsAssignmentJourneyLatenessReviewDto,
  LmsAssignmentJourneyPageQueryDto,
  LmsAssignmentJourneyPublishDto,
} from './dto/lms-assignment-journey.dto';

const IDEMPOTENCY_HEADER = { name: 'Idempotency-Key', required: true, description: 'Durable idempotency key' };

/**
 * Feature 64 staff operations: versioned publication, delivery state, extensions and typed
 * lateness review. Every route is disabled until a signed profile admits it (FR-015).
 */
@ApiTags('Assignments')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiResponse({ status: 404, description: 'Not found or RELEASE.OPERATION.DISABLED' })
@Controller('assignments')
@UseGuards(SupabaseGuard, LmsJourneyAdmissionGuard)
export class LmsAssignmentJourneyController {
  constructor(
    private readonly publications: LmsAssignmentPublicationService,
    private readonly extensions: LmsAssignmentExtensionService,
    private readonly deliveryRetry: LmsAssignmentDeliveryRetry,
  ) {}

  @Post(':id/publications')
  @LmsJourneyOperationRoute(LMS_JOURNEY_OPERATION.PUBLISH)
  @Throttle({ long: { limit: 10, ttl: 60_000 } })
  @ApiHeader(IDEMPOTENCY_HEADER)
  @ApiOperation({ summary: 'Publish an immutable assignment version to the server-derived audience' })
  @ApiResponse({ status: 201, description: '{ publicationId, version, audienceCount }' })
  @ApiResponse({ status: 200, description: 'Replay of the same intent' })
  @ApiResponse({ status: 403, description: 'LMS.ASSIGNMENT.CAPABILITY_REQUIRED' })
  @ApiResponse({ status: 409, description: 'LMS.ASSIGNMENT.STALE_VERSION or INTENT_REUSED' })
  @ApiResponse({ status: 422, description: 'LMS.ASSIGNMENT.AUDIENCE_EMPTY' })
  async publish(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LmsAssignmentJourneyPublishDto,
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    const outcome = await this.publications.publish(
      requestTenantId(req),
      requestActorId(req),
      id,
      dto,
      idempotencyHeader(req.headers ?? {}),
    );
    return replayAware(res, outcome);
  }

  @Get(':id/publications/:publicationId/deliveries')
  @LmsJourneyOperationRoute(LMS_JOURNEY_OPERATION.PUBLISH)
  @Throttle({ long: { limit: 60, ttl: 60_000 } })
  @ApiOperation({ summary: 'Per-recipient delivery state of a publication' })
  @ApiResponse({ status: 200, description: 'Cursor page of { recipientRef, channel, state, updatedAt }' })
  @ApiResponse({ status: 403, description: 'LMS.ASSIGNMENT.CAPABILITY_REQUIRED' })
  deliveries(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('publicationId', ParseUUIDPipe) publicationId: string,
    @Query() query: LmsAssignmentJourneyPageQueryDto,
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    noStore(res);
    return this.publications.listDeliveries(requestTenantId(req), requestActorId(req), id, publicationId, query);
  }

  @Post(':id/publications/:publicationId/deliveries/:deliveryId/retry')
  @LmsJourneyOperationRoute(LMS_JOURNEY_OPERATION.PUBLISH)
  @Throttle({ long: { limit: 10, ttl: 60_000 } })
  @ApiHeader(IDEMPOTENCY_HEADER)
  @ApiOperation({ summary: 'Re-arm one unfinished external delivery under its existing effect key (never republishes)' })
  @ApiResponse({ status: 201, type: LmsAssignmentJourneyDeliveryRetryResultDto, description: '{ deliveryId, state }' })
  @ApiResponse({ status: 409, description: 'DELIVERY_NOT_RETRYABLE or DELIVERY_DISPATCH_DISABLED (state unchanged)' })
  retryDelivery(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('publicationId', ParseUUIDPipe) publicationId: string,
    @Param('deliveryId', ParseUUIDPipe) deliveryId: string,
    @Body() dto: LmsAssignmentJourneyRetryDeliveryDto,
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ): Promise<LmsAssignmentJourneyDeliveryRetryResultDto> {
    noStore(res);
    const ids = { assignmentId: id, publicationId, deliveryId };
    return this.deliveryRetry.retry(requestTenantId(req), requestActorId(req), ids, dto);
  }

  @Post(':id/extensions')
  @LmsJourneyOperationRoute(LMS_JOURNEY_OPERATION.GRANT_EXTENSION)
  @Throttle({ long: { limit: 60, ttl: 60_000 } })
  @ApiHeader(IDEMPOTENCY_HEADER)
  @ApiOperation({ summary: 'Grant an extension or accommodation fact (append-only version)' })
  @ApiResponse({ status: 201, description: '{ extensionId, version, dueAt }' })
  @ApiResponse({ status: 403, description: 'LMS.ASSIGNMENT.CAPABILITY_REQUIRED' })
  @ApiResponse({ status: 409, description: 'Stale version or intent reused' })
  async grantExtension(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LmsAssignmentJourneyExtensionDto,
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    const outcome = await this.extensions.grant(requestTenantId(req), requestActorId(req), id, dto);
    return replayAware(res, outcome);
  }

  @Post('lateness/:attemptId/review')
  @LmsJourneyOperationRoute(LMS_JOURNEY_OPERATION.REVIEW_LATENESS)
  @Throttle({ long: { limit: 60, ttl: 60_000 } })
  @ApiHeader(IDEMPOTENCY_HEADER)
  @ApiOperation({ summary: 'Record a typed review outcome for late or indeterminate work' })
  @ApiResponse({ status: 201, description: 'New lateness fact version' })
  @ApiResponse({ status: 403, description: 'LMS.ASSIGNMENT.CAPABILITY_REQUIRED' })
  @ApiResponse({ status: 409, description: 'REVIEW_NOT_OPEN or POLICY_REQUIRED' })
  async reviewLateness(
    @Param('attemptId', ParseUUIDPipe) attemptId: string,
    @Body() dto: LmsAssignmentJourneyLatenessReviewDto,
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    const outcome = await this.extensions.review(requestTenantId(req), requestActorId(req), attemptId, dto);
    return replayAware(res, outcome);
  }
}

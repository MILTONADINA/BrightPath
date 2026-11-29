import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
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
import { LMS_JOURNEY_OPERATION } from './journey/lms-assignment-journey.operations';
import {
  LmsJourneyAdmissionGuard,
  LmsJourneyOperationRoute,
} from './journey/lms-assignment-journey-admission.guard';
import { LmsAssignmentPublicationService } from './journey/lms-assignment-publication.service';
import { LmsAssignmentLatenessReviewService } from './journey/lms-assignment-lateness-review.service';
import { LmsAssignmentDeliveryRetry } from './journey/lms-assignment-delivery-retry.helper';
import * as dtos from './dto/lms-assignment-journey.dto';
import * as doc from './lms-assignment-journey.controller.swagger';
import * as routes from './lms-assignment-journey.controller.routes';

/**
 * Feature 64 staff operations: versioned publication, delivery state and typed lateness
 * review (extensions are feature 65's POST /lms/assignments/:id/extensions). Every route is
 * disabled until a signed profile admits it (FR-015).
 */
@ApiTags('Assignments')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse(doc.CLASS_UNAUTHORIZED)
@ApiResponse(doc.CLASS_404)
@Controller('assignments')
@UseGuards(SupabaseGuard, LmsJourneyAdmissionGuard)
export class LmsAssignmentJourneyController {
  constructor(
    private readonly publications: LmsAssignmentPublicationService,
    private readonly lateness: LmsAssignmentLatenessReviewService,
    private readonly deliveryRetry: LmsAssignmentDeliveryRetry,
  ) {}

  @Post(':id/publications')
  @LmsJourneyOperationRoute(LMS_JOURNEY_OPERATION.PUBLISH)
  @Throttle({ long: { limit: 10, ttl: 60_000 } })
  @ApiHeader(doc.IDEMPOTENCY_HEADER)
  @ApiOperation(doc.PUBLISH_OPERATION)
  @ApiResponse(doc.PUBLISH_201)
  @ApiResponse(doc.PUBLISH_200)
  @ApiResponse(doc.CAPABILITY_403)
  @ApiResponse(doc.PUBLISH_409)
  @ApiResponse(doc.PUBLISH_422)
  async publish(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: dtos.LmsAssignmentJourneyPublishDto,
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    return routes.publish(this.publications, id, dto, req, res);
  }

  @Get(':id/publications/:publicationId/deliveries')
  @LmsJourneyOperationRoute(LMS_JOURNEY_OPERATION.PUBLISH)
  @Throttle({ long: { limit: 60, ttl: 60_000 } })
  @ApiOperation(doc.DELIVERIES_OPERATION)
  @ApiResponse(doc.DELIVERIES_200)
  @ApiResponse(doc.CAPABILITY_403)
  deliveries(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('publicationId', ParseUUIDPipe) publicationId: string,
    @Query() query: dtos.LmsAssignmentJourneyPageQueryDto,
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    return routes.deliveries(
      this.publications,
      id,
      publicationId,
      query,
      req,
      res,
    );
  }

  @Post(':id/publications/:publicationId/deliveries/:deliveryId/retry')
  @LmsJourneyOperationRoute(LMS_JOURNEY_OPERATION.PUBLISH)
  @Throttle({ long: { limit: 10, ttl: 60_000 } })
  @ApiHeader(doc.IDEMPOTENCY_HEADER)
  @ApiOperation(doc.RETRY_DELIVERY_OPERATION)
  @ApiResponse(doc.RETRY_DELIVERY_201)
  @ApiResponse(doc.RETRY_DELIVERY_409)
  retryDelivery(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('publicationId', ParseUUIDPipe) publicationId: string,
    @Param('deliveryId', ParseUUIDPipe) deliveryId: string,
    @Body() dto: dtos.LmsAssignmentJourneyRetryDeliveryDto,
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ): Promise<dtos.LmsAssignmentJourneyDeliveryRetryResultDto> {
    return routes.retryDelivery(
      this.deliveryRetry,
      id,
      publicationId,
      deliveryId,
      dto,
      req,
      res,
    );
  }

  @Post('lateness/:attemptId/review')
  @LmsJourneyOperationRoute(LMS_JOURNEY_OPERATION.REVIEW_LATENESS)
  @Throttle({ long: { limit: 60, ttl: 60_000 } })
  @ApiHeader(doc.IDEMPOTENCY_HEADER)
  @ApiOperation(doc.REVIEW_LATENESS_OPERATION)
  @ApiResponse(doc.REVIEW_LATENESS_201)
  @ApiResponse(doc.REVIEW_LATENESS_200)
  @ApiResponse(doc.CAPABILITY_403)
  @ApiResponse(doc.REVIEW_LATENESS_409)
  async reviewLateness(
    @Param('attemptId', ParseUUIDPipe) attemptId: string,
    @Body() dto: dtos.LmsAssignmentJourneyLatenessReviewDto,
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    return routes.reviewLateness(this.lateness, attemptId, dto, req, res);
  }
}

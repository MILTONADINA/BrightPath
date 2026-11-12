import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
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
import { SupabaseGuard } from '../../auth/supabase.guard';
import { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { requestActorId, requestTenantId } from '../../common/request-identity';
import { LMS_JOURNEY_OPERATION } from './lms-assignment-journey.operations';
import { LmsJourneyAdmissionGuard, LmsJourneyOperationRoute } from './lms-assignment-journey-admission.guard';
import { idempotencyHeader, noStore, replayAware } from './lms-assignment-journey-http.helper';
import { LmsAssignmentAttemptService } from './lms-assignment-attempt.service';
import { LmsAssignmentResultService } from './lms-assignment-result.service';
import {
  LmsAssignmentJourneyPageQueryDto,
  LmsAssignmentJourneySubmitAttemptDto,
} from '../dto/lms-assignment-journey.dto';

/**
 * Feature 64 learner routes. The learner is always the verified principal (FR-013); every
 * assignment outside the caller's current audience answers 404 (FR-004).
 */
@ApiTags('Assignments')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiResponse({ status: 404, description: 'Not found or RELEASE.OPERATION.DISABLED' })
@Controller('assignments')
@UseGuards(SupabaseGuard, LmsJourneyAdmissionGuard)
export class LmsAssignmentJourneyLearnerController {
  constructor(
    private readonly attempts: LmsAssignmentAttemptService,
    private readonly results: LmsAssignmentResultService,
  ) {}

  @Get(':id/published-version')
  @LmsJourneyOperationRoute(LMS_JOURNEY_OPERATION.SUBMIT_ATTEMPT)
  @Throttle({ long: { limit: 60, ttl: 60_000 } })
  @ApiOperation({ summary: 'The exact published version the learner may read' })
  @ApiResponse({ status: 200, description: 'Published version' })
  publishedVersion(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    noStore(res);
    return this.attempts.publishedVersion(requestTenantId(req), requestActorId(req), id);
  }

  @Post(':id/attempts')
  @LmsJourneyOperationRoute(LMS_JOURNEY_OPERATION.SUBMIT_ATTEMPT)
  @Throttle({ long: { limit: 6, ttl: 60_000 } })
  @ApiHeader({ name: 'Idempotency-Key', required: true, description: 'Durable idempotency key' })
  @ApiOperation({ summary: 'Submit a numbered, version-bound attempt (opaque file ids only)' })
  @ApiResponse({ status: 201, description: '{ attemptId, attemptNo, state, submitted, lateness }' })
  @ApiResponse({ status: 200, description: 'Replay of the same intent' })
  @ApiResponse({ status: 409, description: 'ATTEMPT_CONFLICTED or INTENT_REUSED' })
  @ApiResponse({ status: 422, description: 'FILE_NOT_USABLE or ATTEMPT_REJECTED' })
  async submit(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LmsAssignmentJourneySubmitAttemptDto,
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    const outcome = await this.attempts.submit(
      requestTenantId(req),
      requestActorId(req),
      id,
      dto,
      idempotencyHeader(req.headers ?? {}),
    );
    return replayAware(res, outcome);
  }

  @Get(':id/attempts/me')
  @LmsJourneyOperationRoute(LMS_JOURNEY_OPERATION.SUBMIT_ATTEMPT)
  @Throttle({ long: { limit: 60, ttl: 60_000 } })
  @ApiOperation({ summary: "The caller's attempts with file states" })
  @ApiResponse({ status: 200, description: 'Cursor page of attempts' })
  myAttempts(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: LmsAssignmentJourneyPageQueryDto,
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    noStore(res);
    return this.attempts.listMine(requestTenantId(req), requestActorId(req), id, query);
  }

  @Get(':id/results/me')
  @LmsJourneyOperationRoute(LMS_JOURNEY_OPERATION.READ_RECEIPT)
  @Throttle({ long: { limit: 60, ttl: 60_000 } })
  @ApiOperation({ summary: 'Released results with separate delivery and read state' })
  @ApiResponse({ status: 200, description: 'Released result versions' })
  myResults(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    noStore(res);
    return this.results.learnerResults(requestTenantId(req), requestActorId(req), id);
  }

  @Post('results/:resultId/read')
  @HttpCode(HttpStatus.NO_CONTENT)
  @LmsJourneyOperationRoute(LMS_JOURNEY_OPERATION.READ_RECEIPT)
  @Throttle({ long: { limit: 60, ttl: 60_000 } })
  @ApiOperation({ summary: 'Learner read receipt (never inferred from delivery)' })
  @ApiResponse({ status: 204, description: 'Recorded' })
  async markRead(
    @Param('resultId', ParseUUIDPipe) resultId: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<void> {
    await this.results.markRead(requestTenantId(req), requestActorId(req), resultId);
  }
}

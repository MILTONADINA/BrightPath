import {
  Body,
  Controller,
  Headers,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  LMS_QUIZ_LEARNER_ROLES,
  requireLmsIdempotencyKey,
  type LmsQuizJourneyRequest,
} from './lms-quiz-journey.helper';
import { LmsQuizJourneyAttemptService } from './lms-quiz-journey-attempt.service';
import { LmsQuizJourneyAnswerService } from './lms-quiz-journey-answer.service';
import {
  LmsQuizJourneyAttemptDto,
  LmsQuizJourneyStartDto,
  LmsQuizJourneySubmitDto,
} from './dto/lms-quiz-journey.dto';

/**
 * BPB-LMS-QUIZ-JOURNEY timed-attempt routes (FR-002), relative to /api/v1. PUT
 * attempts/:id/answers/:questionId and GET attempts/:id duplicated the feature 71
 * routes and were removed (feature 71 owns them: DC-1 and its l.172 delegate only
 * publication and submission here). Contract only in
 * release 1: there is no learner actor (LB-18) and the release profile lists none of these
 * operations, so the global ReleaseAdmissionGuard denies them before any domain read.
 */
@ApiTags('LMS Quiz Journey')
@ApiBearerAuth('supabase-jwt')
@ApiNotFoundResponse({
  description: "Unknown, foreign or another learner's attempt (identical body)",
})
@ApiForbiddenResponse({ description: 'LMS.ATTEMPT.NOT_AUTHORIZED' })
@Controller('lms')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(...LMS_QUIZ_LEARNER_ROLES)
export class LmsQuizJourneyAttemptController {
  constructor(
    private readonly attempts: LmsQuizJourneyAttemptService,
    private readonly answers: LmsQuizJourneyAnswerService,
  ) {}

  @Post('quizzes/:id/attempts/start')
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiOperation({
    summary:
      'Authorize and start a timed attempt on the exact published version',
  })
  @ApiCreatedResponse({ type: LmsQuizJourneyAttemptDto })
  start(
    @Request() req: LmsQuizJourneyRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LmsQuizJourneyStartDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<LmsQuizJourneyAttemptDto> {
    requireLmsIdempotencyKey(key);
    return this.attempts.start(
      requireActorId(req.user.sub),
      id,
      dto,
      req.organizationScope,
      requireTenantId(req.user.tenant_id),
    );
  }

  @Post('attempts/:id/submit')
  @HttpCode(200)
  @Throttle({ long: { ttl: 60_000, limit: 10 } })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiOperation({
    summary: 'Submit; a replay of the same intent returns the existing outcome',
  })
  @ApiOkResponse({ type: LmsQuizJourneyAttemptDto })
  @ApiConflictResponse({
    description: 'LMS.ATTEMPT.ALREADY_FINAL with the existing status',
  })
  submit(
    @Request() req: LmsQuizJourneyRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LmsQuizJourneySubmitDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<LmsQuizJourneyAttemptDto> {
    requireLmsIdempotencyKey(key);
    return this.answers.submit(
      requireActorId(req.user.sub),
      id,
      dto,
      req.organizationScope,
      requireTenantId(req.user.tenant_id),
    );
  }
}

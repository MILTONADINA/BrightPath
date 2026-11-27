import { Body, Controller, Get, Headers, HttpCode, Param, ParseUUIDPipe, Post, Query, Request, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { LMS_QUIZ_STAFF_ROLES, requireLmsIdempotencyKey, type LmsQuizJourneyRequest } from './lms-quiz-journey.helper';
import { LmsQuizJourneyPublishService } from './lms-quiz-journey-publish.service';
import { LmsQuizJourneyReadService } from './lms-quiz-journey-read.service';
import { LmsQuizJourneyStaffService } from './lms-quiz-journey-staff.service';
import {
  LmsQuizJourneyAttemptDto,
  LmsQuizJourneyAttemptListQueryDto,
  LmsQuizJourneyExtensionDto,
  LmsQuizJourneyListQueryDto,
  LmsQuizJourneyPublicationDto,
  LmsQuizJourneyPublishDto,
  LmsQuizJourneyReconcileDto,
} from './dto/lms-quiz-journey.dto';

/**
 * BPB-LMS-QUIZ-JOURNEY staff routes (feature 70), relative to /api/v1. Capability grants are
 * deny-by-default (OWNER-GRANT-001) and the release profile lists none of these operations, so
 * the global ReleaseAdmissionGuard denies them before any domain read.
 */
@ApiTags('LMS Quiz Journey')
@ApiBearerAuth('supabase-jwt')
@ApiNotFoundResponse({ description: 'Unknown, foreign or unauthorized record (identical body)' })
@Controller('lms')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(...LMS_QUIZ_STAFF_ROLES)
export class LmsQuizJourneyController {
  constructor(
    private readonly publishing: LmsQuizJourneyPublishService,
    private readonly reads: LmsQuizJourneyReadService,
    private readonly staff: LmsQuizJourneyStaffService,
  ) {}

  @Get('quizzes')
  @ApiOperation({ summary: 'Staff list of published quizzes for assigned offerings (keyset, <= 100)' })
  @ApiOkResponse({ description: 'Keyset page of LmsQuizJourneyQuizSummaryDto' })
  listQuizzes(@Request() req: LmsQuizJourneyRequest, @Query() query: LmsQuizJourneyListQueryDto) {
    return this.reads.listQuizzes(
      requireActorId(req.user.sub), query, req.organizationScope, requireTenantId(req.user.tenant_id),
    );
  }

  @Get('quizzes/:id/attempts')
  @ApiOperation({ summary: 'Attempts of one published version: state and timing, no answers' })
  @ApiOkResponse({ description: 'Keyset page of LmsQuizJourneyAttemptDto' })
  listAttempts(
    @Request() req: LmsQuizJourneyRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: LmsQuizJourneyAttemptListQueryDto,
  ) {
    return this.reads.listAttempts(
      requireActorId(req.user.sub), id, query, req.organizationScope, requireTenantId(req.user.tenant_id),
    );
  }

  @Post('quizzes/:id/publish')
  @Throttle({ long: { ttl: 60_000, limit: 10 } })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiOperation({ summary: 'Publish an immutable quiz version to the server-derived cohort (FR-001)' })
  @ApiCreatedResponse({ type: LmsQuizJourneyPublicationDto })
  @ApiUnprocessableEntityResponse({ description: 'LMS.QUIZ.NOT_PUBLISHABLE with every failing reason' })
  @ApiConflictResponse({ description: 'STALE_BASE_VERSION or intent reused with a different request' })
  publish(
    @Request() req: LmsQuizJourneyRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LmsQuizJourneyPublishDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<LmsQuizJourneyPublicationDto> {
    requireLmsIdempotencyKey(key);
    return this.publishing.publish(
      requireActorId(req.user.sub), id, dto, req.organizationScope, requireTenantId(req.user.tenant_id),
    );
  }

  @Post('attempts/:id/extensions')
  @Throttle({ long: { ttl: 60_000, limit: 10 } })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiOperation({ summary: 'Reasoned, attributed accommodation extension; moves the deadline only by this record' })
  @ApiCreatedResponse({ type: LmsQuizJourneyAttemptDto })
  @ApiConflictResponse({ description: 'LMS.ATTEMPT.ALREADY_FINAL' })
  extend(
    @Request() req: LmsQuizJourneyRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LmsQuizJourneyExtensionDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<LmsQuizJourneyAttemptDto> {
    requireLmsIdempotencyKey(key);
    return this.staff.extend(
      requireActorId(req.user.sub), id, dto, req.organizationScope, requireTenantId(req.user.tenant_id),
    );
  }

  @Post('attempts/:id/reconcile')
  @HttpCode(200)
  @Throttle({ long: { ttl: 60_000, limit: 10 } })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiOperation({ summary: 'Reconcile an expired or indeterminate attempt to its original identity' })
  @ApiOkResponse({ type: LmsQuizJourneyAttemptDto })
  reconcile(
    @Request() req: LmsQuizJourneyRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LmsQuizJourneyReconcileDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<LmsQuizJourneyAttemptDto> {
    requireLmsIdempotencyKey(key);
    return this.staff.reconcile(
      requireActorId(req.user.sub), id, dto, req.organizationScope, requireTenantId(req.user.tenant_id),
    );
  }
}

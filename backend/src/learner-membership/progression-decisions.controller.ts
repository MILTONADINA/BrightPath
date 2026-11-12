import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import {
  LearnerMembershipCorrectionDto,
  LearnerMembershipCorrectionViewDto,
  LearnerMembershipDecisionDto,
  LearnerMembershipDecisionListQueryDto,
  LearnerMembershipDecisionPageDto,
  LearnerMembershipDecisionViewDto,
  LearnerMembershipHistoryDto,
  LearnerMembershipPageQueryDto,
  LearnerMembershipReentryDto,
} from './dto/learner-membership.dto';
import { LearnerMembershipReentryResultDto } from './dto/learner-membership-batch-reentry.dto';
import { LearnerMembershipOperationGuard } from './learner-membership-operation.guard';
import { ApiLearnerMembershipController, LearnerMembershipRoute } from './learner-membership-route.helper';
import { ProgressionCorrectionService } from './progression-correction.service';
import { ProgressionDecisionService } from './progression-decision.service';
import { ProgressionReadService } from './progression-read.service';
import { ProgressionReentryService } from './progression-reentry.service';

/**
 * Feature 22 progression decisions, corrections, re-entries and reads. Tenant
 * and actor come from the verified token; the school leaf from the capability
 * grant (FR-001). Every route answers RELEASE.OPERATION.DISABLED until a
 * release profile admits it (FR-005). Every POST is ZERO_OR_ONE: it needs an
 * Idempotency-Key bound to the shared IdempotencyInterceptor plus a body
 * intent_id (FR-003).
 */
@ApiLearnerMembershipController()
@Controller('progression')
@UseGuards(SupabaseGuard, LearnerMembershipOperationGuard)
export class ProgressionDecisionsController {
  constructor(
    private readonly decisions: ProgressionDecisionService,
    private readonly corrections: ProgressionCorrectionService,
    private readonly reentries: ProgressionReentryService,
    private readonly reads: ProgressionReadService,
  ) {}

  @Post('decisions')
  @LearnerMembershipRoute('PROGRESSION_DECISION_RECORD')
  @ApiOperation({ summary: 'Record one reasoned human promote, repeat or graduate decision (idempotent by intent_id)' })
  @ApiCreatedResponse({
    type: LearnerMembershipDecisionViewDto,
    description: 'The decision; a replay of the same intent returns the same decision and effect',
  })
  @ApiUnprocessableEntityResponse({
    description:
      'PROGRESSION.POLICY.MISSING, PROGRESSION.POLICY.NOT_CURRENT, PROGRESSION.EVIDENCE.INCOMPLETE, or PROGRESSION.PROGRAMME.UNAVAILABLE (unavailable pending its own schema and acceptance)',
  })
  record(@Body() dto: LearnerMembershipDecisionDto, @Req() req: Request) {
    return this.decisions.record(requireTenantId(req.user?.tenant_id), requireActorId(req.user?.sub), dto);
  }

  @Post('decisions/:id/corrections')
  @LearnerMembershipRoute('PROGRESSION_DECISION_CORRECT')
  @ApiOperation({ summary: 'Append a correction or appeal outcome to a decision; the original is never edited' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiCreatedResponse({ type: LearnerMembershipCorrectionViewDto, description: 'The appended correction' })
  correct(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LearnerMembershipCorrectionDto,
    @Req() req: Request,
  ) {
    return this.corrections.correct(requireTenantId(req.user?.tenant_id), requireActorId(req.user?.sub), id, dto);
  }

  @Post('reentries')
  @LearnerMembershipRoute('PROGRESSION_REENTRY_RECORD')
  @ApiOperation({ summary: 'Create one new membership after a prior withdrawal or graduation' })
  @ApiCreatedResponse({
    type: LearnerMembershipReentryResultDto,
    description: 'The re-entry with its new membership as effect_id',
  })
  reenter(@Body() dto: LearnerMembershipReentryDto, @Req() req: Request) {
    return this.reentries.reenter(requireTenantId(req.user?.tenant_id), requireActorId(req.user?.sub), dto);
  }

  @Get('decisions')
  @LearnerMembershipRoute('PROGRESSION_DECISION_LIST')
  @ApiOperation({ summary: 'Keyset page of decisions at the caller leaf (limit <= 100)' })
  @ApiOkResponse({ type: LearnerMembershipDecisionPageDto, description: 'data, next_cursor and complete' })
  list(@Query() query: LearnerMembershipDecisionListQueryDto, @Req() req: Request) {
    return this.reads.listDecisions(requireTenantId(req.user?.tenant_id), requireActorId(req.user?.sub), query);
  }

  @Get('learners/:learnerId/history')
  @LearnerMembershipRoute('PROGRESSION_HISTORY_READ')
  @ApiOperation({ summary: 'Membership, decision and correction timeline of one learner' })
  @ApiParam({ name: 'learnerId', format: 'uuid' })
  @ApiOkResponse({ type: LearnerMembershipHistoryDto, description: 'Bounded timeline with completeness flags' })
  history(
    @Param('learnerId', ParseUUIDPipe) learnerId: string,
    @Query() query: LearnerMembershipPageQueryDto,
    @Req() req: Request,
  ) {
    return this.reads.history(requireTenantId(req.user?.tenant_id), requireActorId(req.user?.sub), learnerId, query);
  }
}

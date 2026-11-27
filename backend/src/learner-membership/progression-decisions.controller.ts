import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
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
  LearnerMembershipDecisionDto,
  LearnerMembershipDecisionListQueryDto,
  LearnerMembershipPageQueryDto,
  LearnerMembershipReentryDto,
} from './dto/learner-membership.dto';
import { LearnerMembershipOperationGuard } from './learner-membership-operation.guard';
import {
  ApiLearnerMembershipController,
  LearnerMembershipRoute,
} from './learner-membership-route.helper';
import * as S from './progression-decisions.controller.swagger';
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
  @ApiOperation(S.RECORD_OPERATION)
  @ApiCreatedResponse(S.RECORD_CREATED)
  @ApiUnprocessableEntityResponse(S.RECORD_UNPROCESSABLE)
  record(@Body() dto: LearnerMembershipDecisionDto, @Req() req: Request) {
    return this.decisions.record(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      dto,
    );
  }

  @Post('decisions/:id/corrections')
  @LearnerMembershipRoute('PROGRESSION_DECISION_CORRECT')
  @ApiOperation(S.CORRECT_OPERATION)
  @ApiParam(S.CORRECT_PARAM)
  @ApiCreatedResponse(S.CORRECT_CREATED)
  correct(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LearnerMembershipCorrectionDto,
    @Req() req: Request,
  ) {
    return this.corrections.correct(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      id,
      dto,
    );
  }

  @Post('reentries')
  @LearnerMembershipRoute('PROGRESSION_REENTRY_RECORD')
  @ApiOperation(S.REENTER_OPERATION)
  @ApiCreatedResponse(S.REENTER_CREATED)
  reenter(@Body() dto: LearnerMembershipReentryDto, @Req() req: Request) {
    return this.reentries.reenter(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      dto,
    );
  }

  @Get('decisions')
  @LearnerMembershipRoute('PROGRESSION_DECISION_LIST')
  @ApiOperation(S.LIST_OPERATION)
  @ApiOkResponse(S.LIST_OK)
  list(
    @Query() query: LearnerMembershipDecisionListQueryDto,
    @Req() req: Request,
  ) {
    return this.reads.listDecisions(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      query,
    );
  }

  @Get('learners/:learnerId/history')
  @LearnerMembershipRoute('PROGRESSION_HISTORY_READ')
  @ApiOperation(S.HISTORY_OPERATION)
  @ApiParam(S.HISTORY_PARAM)
  @ApiOkResponse(S.HISTORY_OK)
  history(
    @Param('learnerId', ParseUUIDPipe) learnerId: string,
    @Query() query: LearnerMembershipPageQueryDto,
    @Req() req: Request,
  ) {
    return this.reads.history(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      learnerId,
      query,
    );
  }
}

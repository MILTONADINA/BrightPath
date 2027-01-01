import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { SupabaseGuard } from '../auth/supabase.guard';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import { ProjectedResponse } from '../common/validation/response-projection';
import { TvetUnitKeyPipe } from './competency/tvet-competency-controller.helper';
import {
  RequiresTvetCompetencyRead,
  TvetCompetencyReadGuard,
  type TvetCompetencyReadRequest,
} from './competency/tvet-competency-read.guard';
import {
  TvetCompetencyReadsService,
  type TvetCompetencyReader,
} from './competency/tvet-competency-reads.service';
import {
  TvetCompetencyAttemptListQueryDto,
  TvetCompetencyAttemptPageView,
  TvetCompetencyAwardDecisionListQueryDto,
  TvetCompetencyAwardDecisionPageView,
  TvetCompetencyReadQueryDto,
  TvetCompetencyRuleVersionView,
} from './dto/tvet-competency-reads.dto';

function reader(req: TvetCompetencyReadRequest): TvetCompetencyReader {
  return {
    tenantId: requireTenantId(req.user?.tenant_id),
    userId: requireActorId(req.user?.sub ?? undefined),
    // Set by the guard; absent covers no school.
    scope: req.organizationScope ?? { tenantWide: false, organizationIds: [] },
  };
}

/** Feature 91: the competency reads, each behind its own stored grant. */
@ApiTags('TVET')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Capability not granted' })
@ApiNotFoundResponse({ description: 'Not found in this tenant and school' })
@Controller('tvet')
@UseGuards(SupabaseGuard, TvetCompetencyReadGuard)
export class TvetCompetencyReadsController {
  constructor(private readonly reads: TvetCompetencyReadsService) {}

  @Get('competency-rule-versions/:ruleVersionId')
  @RequiresTvetCompetencyRead('tvet.competency.rule_version.read')
  @Throttle({ short: { limit: 120, ttl: 60000 } })
  @ApiOperation({ summary: 'One approved competency rule version' })
  @ApiParam({ name: 'ruleVersionId', format: 'uuid' })
  @ProjectedResponse(TvetCompetencyRuleVersionView)
  ruleVersion(
    @Param('ruleVersionId', ParseUUIDPipe) ruleVersionId: string,
    @Query() query: TvetCompetencyReadQueryDto,
    @Req() req: TvetCompetencyReadRequest,
  ) {
    return this.reads.ruleVersion(reader(req), ruleVersionId, query);
  }

  @Get('students/:studentId/units/:unitKey/attempts')
  @RequiresTvetCompetencyRead('tvet.competency.attempt.read')
  @Throttle({ short: { limit: 120, ttl: 60000 } })
  @ApiOperation({
    summary: 'Attempts of a learner for a unit version, newest first',
  })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  @ApiParam({ name: 'unitKey', type: String })
  @ProjectedResponse(TvetCompetencyAttemptPageView)
  attempts(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Param('unitKey', TvetUnitKeyPipe) unitKey: string,
    @Query() query: TvetCompetencyAttemptListQueryDto,
    @Req() req: TvetCompetencyReadRequest,
  ) {
    return this.reads.attempts(reader(req), studentId, unitKey, query);
  }

  @Get('students/:studentId/awards/decisions')
  @RequiresTvetCompetencyRead('tvet.competency.award.decision.read')
  @Throttle({ short: { limit: 120, ttl: 60000 } })
  @ApiOperation({ summary: 'Award decisions of a learner, newest first' })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  @ProjectedResponse(TvetCompetencyAwardDecisionPageView)
  awardDecisions(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Query() query: TvetCompetencyAwardDecisionListQueryDto,
    @Req() req: TvetCompetencyReadRequest,
  ) {
    return this.reads.awardDecisions(reader(req), studentId, query);
  }
}

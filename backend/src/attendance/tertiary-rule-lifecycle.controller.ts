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
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ReplayedThrough } from '../common/interceptors/idempotency.interceptor';
import { ProjectedResponse } from '../common/validation/response-projection';
import { PrismaService } from '../prisma/prisma.service';
import {
  TertiaryDraftEngagementRuleDto,
  TertiaryDraftProgrammeRuleDto,
  TertiaryPublishRuleDto,
  TertiaryRuleViewDto,
} from './dto/tertiary-rule-lifecycle.dto';
import { withTertiarySchema } from './tertiary-attendance-decisions.helper';
import { TertiaryRuleApproverGuard } from './tertiary-rule-approver.guard';
import {
  actorOfRuleRequest,
  type RuleActor,
} from './tertiary-rule-authority.helper';
import { draftRule } from './tertiary-rule-draft.helper';
import { publishRule } from './tertiary-rule-publish.helper';
import { draftReplay, publishReplay } from './tertiary-rule-replay.helper';

type RuleRequest = { tertiaryRuleActor?: RuleActor };

/**
 * J148 and J149 (PROVISIONAL): programme attendance rules and the engagement
 * definition, drafted by one school-named approver and published by another.
 */
@ApiTags('Tertiary attendance decisions')
@ApiBearerAuth('supabase-jwt')
@ApiForbiddenResponse({ description: 'Named attendance rule approver only' })
@Controller('tertiary/attendance-rules')
@UseGuards(SupabaseGuard, TertiaryRuleApproverGuard)
export class TertiaryRuleLifecycleController {
  constructor(private readonly prisma: PrismaService) {}

  @Post('programme-drafts')
  @ReplayedThrough(draftReplay)
  @Throttle({ long: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Draft the next programme attendance rule' })
  @ProjectedResponse(TertiaryRuleViewDto, { created: true })
  @ApiNotFoundResponse({ description: 'Programme not in the acting school' })
  @ApiConflictResponse({ description: 'Intent reused or concurrent draft' })
  draftProgrammeRule(
    @Req() req: RuleRequest,
    @Body() dto: TertiaryDraftProgrammeRuleDto,
  ) {
    return withTertiarySchema(() =>
      draftRule(this.prisma, actorOfRuleRequest(req), {
        intentId: dto.intent_id,
        kind: 'ELIGIBILITY',
        programmeId: dto.programme_id,
        rule: {
          requires_attendance: dto.requires_attendance,
          attended_statuses: [...dto.counted_statuses].sort(),
          minimum_share_percent: dto.minimum_share_percent,
          excused_treatment: dto.excused_treatment,
        },
      }),
    );
  }

  @Post('engagement-drafts')
  @ReplayedThrough(draftReplay)
  @Throttle({ long: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Draft the next engagement definition' })
  @ProjectedResponse(TertiaryRuleViewDto, { created: true })
  @ApiConflictResponse({ description: 'Intent reused or concurrent draft' })
  draftEngagementRule(
    @Req() req: RuleRequest,
    @Body() dto: TertiaryDraftEngagementRuleDto,
  ) {
    return withTertiarySchema(() =>
      draftRule(this.prisma, actorOfRuleRequest(req), {
        intentId: dto.intent_id,
        kind: 'ENGAGEMENT_MODEL',
        programmeId: null,
        rule: {
          purpose: dto.purpose,
          interpretation: dto.interpretation,
          minimum_cohort: dto.minimum_cohort,
          purpose_withdrawn: dto.purpose_withdrawn,
          bias_evidence_valid: dto.bias_evidence_valid,
        },
      }),
    );
  }

  @Post('drafts/:draftId/publication')
  @ReplayedThrough(publishReplay)
  @Throttle({ long: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Publish the newest draft written by another' })
  @ProjectedResponse(TertiaryRuleViewDto, { created: true })
  @ApiNotFoundResponse({ description: 'No such draft in the acting school' })
  @ApiConflictResponse({
    description: 'Own draft, newer draft, already published or intent reused',
  })
  publish(
    @Req() req: RuleRequest,
    @Param('draftId', ParseUUIDPipe) draftId: string,
    @Body() dto: TertiaryPublishRuleDto,
  ) {
    return withTertiarySchema(() =>
      publishRule(this.prisma, actorOfRuleRequest(req), draftId, dto),
    );
  }
}

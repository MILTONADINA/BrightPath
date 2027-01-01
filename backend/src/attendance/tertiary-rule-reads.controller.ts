import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ProjectedResponse } from '../common/validation/response-projection';
import { PrismaService } from '../prisma/prisma.service';
import {
  TertiaryEngagementFiguresQueryDto,
  TertiaryRuleEngagementPageDto,
  TertiaryRuleListQueryDto,
  TertiaryRulePageDto,
  TertiaryRuleProgrammePageDto,
  TertiarySchoolPageQueryDto,
} from './dto/tertiary-rule-lifecycle.dto';
import { withTertiarySchema } from './tertiary-attendance-decisions.helper';
import { readEngagement } from './tertiary-engagement-read.helper';
import { TertiaryRuleApproverGuard } from './tertiary-rule-approver.guard';
import {
  actorOfRuleRequest,
  type RuleActor,
} from './tertiary-rule-authority.helper';
import { listRuleProgrammes, listRules } from './tertiary-rule-reads.helper';

type RuleRequest = { tertiaryRuleActor?: RuleActor };

/** J148 and J149 reads (PROVISIONAL), for the school-named rule approvers. */
@ApiTags('Tertiary attendance decisions')
@ApiBearerAuth('supabase-jwt')
@ApiForbiddenResponse({ description: 'Named attendance rule approver only' })
@Controller('tertiary/attendance-rules')
@UseGuards(SupabaseGuard, TertiaryRuleApproverGuard)
export class TertiaryRuleReadsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('programmes')
  @Throttle({ long: { limit: 60, ttl: 60_000 } })
  @ApiOperation({ summary: 'List the programmes a rule can be written for' })
  @ProjectedResponse(TertiaryRuleProgrammePageDto)
  programmes(
    @Req() req: RuleRequest,
    @Query() query: TertiarySchoolPageQueryDto,
  ) {
    return withTertiarySchema(() =>
      listRuleProgrammes(this.prisma, actorOfRuleRequest(req), query),
    );
  }

  @Get('versions')
  @Throttle({ long: { limit: 60, ttl: 60_000 } })
  @ApiOperation({ summary: 'List rule drafts and versions of the school' })
  @ProjectedResponse(TertiaryRulePageDto)
  versions(@Req() req: RuleRequest, @Query() query: TertiaryRuleListQueryDto) {
    return withTertiarySchema(() =>
      listRules(this.prisma, actorOfRuleRequest(req), query),
    );
  }

  @Get('engagement')
  @Throttle({ long: { limit: 30, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Read school engagement figures under a published definition',
  })
  @ProjectedResponse(TertiaryRuleEngagementPageDto)
  engagement(
    @Req() req: RuleRequest,
    @Query() query: TertiaryEngagementFiguresQueryDto,
  ) {
    return withTertiarySchema(async () => ({
      pagination: 'LIVE_KEYSET' as const,
      ...(await readEngagement(
        this.prisma,
        actorOfRuleRequest(req),
        query,
        new Date(),
      )),
    }));
  }
}

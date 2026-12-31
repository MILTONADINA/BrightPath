import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { SkipIdempotency } from '../common/skip-idempotency.decorator';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { RecentReauthGuard } from '../auth/recent-reauth.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ProjectResponseOnto } from '../common/validation/response-projection';
import {
  QualificationDraftListQueryDto,
  QualificationDraftPageDto,
  QualificationFamilyParamsDto,
  QualificationPolicyDraftDto,
  QualificationPolicyPublishDto,
  QualificationPolicyViewDto,
  QualificationProgrammeQueryDto,
} from './dto/university-qualification.dto';
import { QualificationPoliciesService } from './qualifications/qualification-policies.service';
import { qualificationActor } from './university-qualification-actor.helper';

/** J150, J151, J155, J156 vocabulary policies. Not enabled for any release. */
@ApiTags('University qualification records')
@ApiBearerAuth('supabase-jwt')
@Controller('university/governance/qualifications')
@UseGuards(SupabaseGuard)
export class UniversityQualificationPoliciesController {
  constructor(private readonly service: QualificationPoliciesService) {}

  @Post(':family/drafts')
  @SkipIdempotency() // intent_id answers a repeat, after the live nomination
  @UseGuards(RecentReauthGuard)
  @HttpCode(200)
  @ApiOperation({ summary: 'Draft a qualification code policy' })
  @ApiOkResponse({ type: QualificationPolicyViewDto })
  @ProjectResponseOnto(QualificationPolicyViewDto)
  draft(
    @Param() { family }: QualificationFamilyParamsDto,
    @Body() dto: QualificationPolicyDraftDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.draft(qualificationActor(req), family, dto);
  }

  @Post(':family/publications')
  @SkipIdempotency() // intent_id answers a repeat, after the live nomination
  @UseGuards(RecentReauthGuard)
  @HttpCode(200)
  @ApiOperation({ summary: 'Publish a draft written by another person' })
  @ApiOkResponse({ type: QualificationPolicyViewDto })
  @ProjectResponseOnto(QualificationPolicyViewDto)
  publish(
    @Param() { family }: QualificationFamilyParamsDto,
    @Body() dto: QualificationPolicyPublishDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.publish(qualificationActor(req), family, dto);
  }

  @Get(':family/current')
  @ApiOperation({ summary: 'Read the code policy in force' })
  @ApiOkResponse({ type: QualificationPolicyViewDto })
  @ProjectResponseOnto(QualificationPolicyViewDto)
  current(
    @Param() { family }: QualificationFamilyParamsDto,
    @Query() query: QualificationProgrammeQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.current(
      qualificationActor(req),
      family,
      query.programme_id,
    );
  }

  @Get(':family/drafts')
  @ApiOperation({ summary: 'List the drafts of one programme' })
  @ApiOkResponse({ type: QualificationDraftPageDto })
  @ProjectResponseOnto(QualificationDraftPageDto)
  async drafts(
    @Param() { family }: QualificationFamilyParamsDto,
    @Query() query: QualificationDraftListQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    const actor = qualificationActor(req);
    const { rows, ...page } = await this.service.drafts(
      actor,
      family,
      query.programme_id,
      query.limit ?? 50,
      query.cursor,
    );
    return {
      pagination: 'LIVE_KEYSET' as const,
      ...page,
      data: rows.map((row, index) => ({
        ...row,
        drafted_by_you: row.actor_id === actor.userId,
        publishable:
          !query.cursor &&
          index === 0 &&
          row.actor_id !== actor.userId &&
          row.supersedes_id === page.head_id &&
          row.effective_to > new Date(),
      })),
    };
  }
}

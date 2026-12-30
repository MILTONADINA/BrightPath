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
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { type AuthenticatedRequest } from '../authenticated-request.interface';
import { RecentReauthGuard } from '../recent-reauth.guard';
import { SupabaseGuard } from '../supabase.guard';
import { ProjectedResponse } from '../../common/validation/response-projection';
import * as Dto from './dto/duty-rules.dto';
import * as Out from './dto/duty-rules-response.dto';
import {
  DUTY_RULE_CONFLICT,
  DUTY_RULE_REFUSED,
  DUTY_RULE_WRITE_LIMIT,
  dutyRuleActorOf,
  dutyRuleSchoolOf,
} from './duty-rules-http.helper';
import { SchoolDutyRuleStandingGuard } from './duty-rules-standing.guard';
import { DutyRulesService } from './duty-rules.service';

/** One school's added duty-conflict rules (feature 82 FR-015). */
@ApiTags('Access - Duty rules')
@ApiBearerAuth('supabase-jwt')
@Controller('access/duty-rules/school')
@UseGuards(SupabaseGuard)
export class SchoolDutyRulesController {
  constructor(private readonly rules: DutyRulesService) {}

  @Get('drafts')
  @ProjectedResponse(Out.DutyRuleDraftPageDto)
  @ApiOperation({ summary: 'List a school’s duty-rule drafts and state' })
  @ApiResponse(DUTY_RULE_REFUSED)
  list(
    @Req() req: AuthenticatedRequest,
    @Query() { organization_id, ...query }: Dto.SchoolDutyRuleListQueryDto,
  ) {
    const scope = dutyRuleSchoolOf(req, organization_id);
    return this.rules.list(dutyRuleActorOf(req), scope, query);
  }

  @Post('drafts')
  @ProjectedResponse(Out.DutyRuleDraftResponseDto, { created: true })
  @UseGuards(SchoolDutyRuleStandingGuard, RecentReauthGuard)
  @Throttle(DUTY_RULE_WRITE_LIMIT)
  @ApiOperation({ summary: 'Draft a school duty-rule version' })
  @ApiResponse(DUTY_RULE_REFUSED)
  @ApiResponse(DUTY_RULE_CONFLICT)
  draft(
    @Req() req: AuthenticatedRequest,
    @Body() { organization_id, ...input }: Dto.SchoolDutyRuleDraftDto,
  ) {
    const scope = dutyRuleSchoolOf(req, organization_id);
    return this.rules.draft(dutyRuleActorOf(req), scope, {
      ...input,
      pairs: input.pairs.map((pair) => ({ ...pair })),
    });
  }

  @Post('drafts/:id/approvals')
  @ProjectedResponse(Out.DutyRuleApprovalResponseDto, { created: true })
  @UseGuards(SchoolDutyRuleStandingGuard, RecentReauthGuard)
  @Throttle(DUTY_RULE_WRITE_LIMIT)
  @ApiOperation({ summary: 'Approve a school draft, as a named approver' })
  @ApiResponse(DUTY_RULE_REFUSED)
  @ApiResponse(DUTY_RULE_CONFLICT)
  approve(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() { organization_id, ...input }: Dto.SchoolDutyRuleDecisionDto,
  ) {
    const scope = dutyRuleSchoolOf(req, organization_id);
    return this.rules.approve(dutyRuleActorOf(req), scope, id, input);
  }

  @Post('drafts/:id/publications')
  @ProjectedResponse(Out.DutyRulePublicationResponseDto, { created: true })
  @UseGuards(SchoolDutyRuleStandingGuard, RecentReauthGuard)
  @Throttle(DUTY_RULE_WRITE_LIMIT)
  @ApiOperation({ summary: 'Publish an approved school draft' })
  @ApiResponse(DUTY_RULE_REFUSED)
  @ApiResponse(DUTY_RULE_CONFLICT)
  publish(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() { organization_id, ...input }: Dto.SchoolDutyRulePublishDto,
  ) {
    const scope = dutyRuleSchoolOf(req, organization_id);
    return this.rules.publish(dutyRuleActorOf(req), scope, id, input);
  }
}

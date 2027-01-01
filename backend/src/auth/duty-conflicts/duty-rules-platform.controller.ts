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
import { PlatformOperatorGrantGuard } from '../../platform/platform-operator-grant.guard';
import { ProjectedResponse } from '../../common/validation/response-projection';
import * as Dto from './dto/duty-rules.dto';
import * as Out from './dto/duty-rules-response.dto';
import {
  DUTY_RULE_CONFLICT,
  DUTY_RULE_REFUSED,
  DUTY_RULE_WRITE_LIMIT,
  dutyRuleActorOf,
} from './duty-rules-http.helper';
import { DutyRulesService } from './duty-rules.service';
import { type DutyRuleScope } from './duty-rules.types';

const PLATFORM: DutyRuleScope = { kind: 'PLATFORM' };

/** Platform-wide duty-conflict rules (feature 82 FR-015). */
@ApiTags('Access - Duty rules')
@ApiBearerAuth('supabase-jwt')
@Controller('access/duty-rules/platform')
@UseGuards(SupabaseGuard, PlatformOperatorGrantGuard)
export class PlatformDutyRulesController {
  constructor(private readonly rules: DutyRulesService) {}

  @Get('drafts')
  @ProjectedResponse(Out.DutyRuleDraftPageDto)
  @ApiOperation({ summary: 'List platform duty-rule drafts and their state' })
  @ApiResponse(DUTY_RULE_REFUSED)
  list(
    @Req() req: AuthenticatedRequest,
    @Query() query: Dto.DutyRuleListQueryDto,
  ) {
    return this.rules.list(dutyRuleActorOf(req), PLATFORM, { ...query });
  }

  @Post('drafts')
  @UseGuards(RecentReauthGuard)
  @ProjectedResponse(Out.DutyRuleDraftResponseDto, { created: true })
  @Throttle(DUTY_RULE_WRITE_LIMIT)
  @ApiOperation({ summary: 'Draft a platform duty-rule version' })
  @ApiResponse(DUTY_RULE_REFUSED)
  @ApiResponse(DUTY_RULE_CONFLICT)
  draft(@Req() req: AuthenticatedRequest, @Body() dto: Dto.DutyRuleDraftDto) {
    return this.rules.draft(dutyRuleActorOf(req), PLATFORM, {
      ...dto,
      pairs: dto.pairs.map((pair) => ({ ...pair })),
    });
  }

  @Post('drafts/:id/approvals')
  @UseGuards(RecentReauthGuard)
  @ProjectedResponse(Out.DutyRuleApprovalResponseDto, { created: true })
  @Throttle(DUTY_RULE_WRITE_LIMIT)
  @ApiOperation({ summary: 'Approve a draft written by someone else' })
  @ApiResponse(DUTY_RULE_REFUSED)
  @ApiResponse(DUTY_RULE_CONFLICT)
  approve(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: Dto.DutyRuleDecisionDto,
  ) {
    return this.rules.approve(dutyRuleActorOf(req), PLATFORM, id, { ...dto });
  }

  @Post('drafts/:id/publications')
  @UseGuards(RecentReauthGuard)
  @ProjectedResponse(Out.DutyRulePublicationResponseDto, { created: true })
  @Throttle(DUTY_RULE_WRITE_LIMIT)
  @ApiOperation({ summary: 'Publish an approved draft as the next version' })
  @ApiResponse(DUTY_RULE_REFUSED)
  @ApiResponse(DUTY_RULE_CONFLICT)
  publish(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: Dto.DutyRulePublishDto,
  ) {
    return this.rules.publish(dutyRuleActorOf(req), PLATFORM, id, { ...dto });
  }
}

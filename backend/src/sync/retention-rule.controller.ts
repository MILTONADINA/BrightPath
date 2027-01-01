import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { RequireMfaProof } from '../auth/mfa-proof.decorator';
import type { SchoolCapabilityRequest } from '../auth/role-grants/school-capability.guard';
import {
  StoredSchoolCapability,
  StoredSchoolCapabilityGuard,
} from '../auth/role-grants/stored-school-capability.guard';
import { requireRequestSnapshot } from '../auth/request-authorization-snapshot.helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { schoolGrantActor } from '../common/school-grant-actor.helper';
import {
  DraftRetentionRuleDto,
  PublishRetentionRuleDto,
  TerminateRetentionRuleDto,
} from './dto/retention-rule.dto';
import { ruleSchool } from './retention-rule.helper';
import { RetentionRuleService } from './retention-rule.service';

/** The admitted person and the school their session acts in. */
function acting(req: SchoolCapabilityRequest) {
  const actor = schoolGrantActor(req);
  const schoolId = ruleSchool(actor, requireRequestSnapshot(req).leafSchoolId);
  return [actor, schoolId] as const;
}

/**
 * J203 / BM-345 (FR-032, addition): the rule lane. Every act runs on the
 * stored grant alone; no role label is consulted. PROVISIONAL: the end
 * authority is the draft capability until the owner rules otherwise.
 */
@ApiTags('Sync')
@ApiBearerAuth('supabase-jwt')
@Controller('sync/retention-rules')
@UseGuards(SupabaseGuard)
export class RetentionRuleController {
  constructor(private readonly rules: RetentionRuleService) {}

  /** Either duty reads the rule: the drafter must see what was drafted. */
  @Get()
  @UseGuards(StoredSchoolCapabilityGuard)
  @StoredSchoolCapability(
    'reports.retention.draft',
    'reports.retention.publish',
  )
  @ApiOperation({ summary: 'Read the school retention rule state (FR-032)' })
  @ApiOkResponse()
  state(@Req() req: SchoolCapabilityRequest) {
    return this.rules.stateView(...acting(req));
  }

  @Post('draft')
  @UseGuards(StoredSchoolCapabilityGuard)
  @StoredSchoolCapability('reports.retention.draft')
  @ApiOperation({ summary: 'Draft a retention rule version (FR-032)' })
  @ApiCreatedResponse()
  draft(
    @Req() req: SchoolCapabilityRequest,
    @Body() dto: DraftRetentionRuleDto,
  ) {
    return this.rules.draft(dto, ...acting(req));
  }

  @Post('publish')
  @UseGuards(StoredSchoolCapabilityGuard)
  @StoredSchoolCapability('reports.retention.publish')
  @RequireMfaProof()
  @ApiOperation({
    summary: 'Publish a drafted rule; a different person, with a second factor',
  })
  @ApiCreatedResponse()
  publish(
    @Req() req: SchoolCapabilityRequest,
    @Body() dto: PublishRetentionRuleDto,
  ) {
    return this.rules.publish(dto, ...acting(req));
  }

  @Post('terminate')
  @UseGuards(StoredSchoolCapabilityGuard)
  @StoredSchoolCapability('reports.retention.draft')
  @ApiOperation({ summary: 'End the published rule with a reason (FR-032)' })
  @ApiCreatedResponse()
  terminate(
    @Req() req: SchoolCapabilityRequest,
    @Body() dto: TerminateRetentionRuleDto,
  ) {
    return this.rules.terminate(dto, ...acting(req));
  }
}

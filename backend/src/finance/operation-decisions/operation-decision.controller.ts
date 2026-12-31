import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { RequireMfaProof } from '../../auth/mfa-proof.decorator';
import type { SchoolCapabilityRequest } from '../../auth/role-grants/school-capability.guard';
import {
  secondFactorProven,
  StoredSchoolCapability,
  StoredSchoolCapabilityGuard,
} from '../../auth/role-grants/stored-school-capability.guard';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { schoolGrantActor } from '../../common/school-grant-actor.helper';
import {
  OperationDecisionDraftDto,
  OperationDecisionRevocationDto,
} from './dto/operation-decision.dto';
import { ReplayedThrough } from '../../common/interceptors/idempotency.interceptor';
import { decisionReplayView } from './operation-decision-rows.helper';
import { OperationDecisionService } from './operation-decision.service';

const DRAFT = 'finance.provider_decision.draft';
const PUBLISH = 'finance.provider_decision.publish';

/** Feature 75: provider operation decisions of a school. */
@ApiTags('Provider Operation Decisions')
@ApiBearerAuth('supabase-jwt')
@Controller('finance/operation-decisions')
@UseGuards(SupabaseGuard, StoredSchoolCapabilityGuard)
@Throttle({ short: { limit: 5, ttl: 1000 } })
export class OperationDecisionController {
  constructor(private readonly decisions: OperationDecisionService) {}

  @Post('drafts')
  @StoredSchoolCapability(DRAFT)
  @RequireMfaProof()
  @ReplayedThrough(decisionReplayView)
  @ApiOperation({ summary: 'Draft a provider operation decision' })
  draft(
    @Req() req: SchoolCapabilityRequest,
    @Body() dto: OperationDecisionDraftDto,
  ) {
    return this.decisions.draft(
      { ...schoolGrantActor(req), proven: secondFactorProven(req) },
      dto,
    );
  }

  @Post('drafts/:draftId/publication')
  @StoredSchoolCapability(PUBLISH)
  @RequireMfaProof()
  @ReplayedThrough(decisionReplayView)
  @ApiOperation({ summary: 'Publish a draft as a second person' })
  publish(
    @Req() req: SchoolCapabilityRequest,
    @Param('draftId', ParseUUIDPipe) draftId: string,
  ) {
    return this.decisions.publish(
      { ...schoolGrantActor(req), proven: secondFactorProven(req) },
      draftId,
    );
  }

  @Post(':id/revocation')
  @StoredSchoolCapability(PUBLISH)
  @RequireMfaProof()
  @ReplayedThrough(decisionReplayView)
  @ApiOperation({ summary: 'Revoke a provider operation decision' })
  revoke(
    @Req() req: SchoolCapabilityRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: OperationDecisionRevocationDto,
  ) {
    return this.decisions.revoke(
      { ...schoolGrantActor(req), proven: secondFactorProven(req) },
      id,
      dto.reason,
    );
  }
}

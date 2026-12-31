import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { RequireMfaProof } from '../../auth/mfa-proof.decorator';
import type { SchoolCapabilityRequest } from '../../auth/role-grants/school-capability.guard';
import {
  StoredSchoolCapability,
  StoredSchoolCapabilityGuard,
} from '../../auth/role-grants/stored-school-capability.guard';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { schoolGrantActor } from '../../common/school-grant-actor.helper';
import { OperationDecisionPageDto } from './dto/operation-decision-page.dto';
import { OperationDecisionListQueryDto } from './dto/operation-decision.dto';
import { OperationDecisionReadService } from './operation-decision-read.service';

const DRAFT = 'finance.governance.provider.draft';
const PUBLISH = 'finance.governance.provider.publish';

/** The reads import no writer, so no audit source sits behind a list. */
@ApiTags('Provider Operation Decisions')
@ApiBearerAuth('supabase-jwt')
@Controller('finance/operation-decisions')
@UseGuards(SupabaseGuard, StoredSchoolCapabilityGuard)
@Throttle({ short: { limit: 5, ttl: 1000 } })
export class OperationDecisionReadController {
  constructor(private readonly reads: OperationDecisionReadService) {}

  @Get()
  @StoredSchoolCapability(DRAFT, PUBLISH)
  @RequireMfaProof()
  @ApiOperation({ summary: 'List provider operation decisions (max 100)' })
  @ApiOkResponse({ type: OperationDecisionPageDto })
  list(
    @Req() req: SchoolCapabilityRequest,
    @Query() query: OperationDecisionListQueryDto,
  ) {
    return this.reads.list(schoolGrantActor(req), query);
  }

  @Get('school-options')
  @StoredSchoolCapability(DRAFT, PUBLISH)
  @RequireMfaProof()
  @ApiOperation({ summary: 'Schools where the caller holds a decision grant' })
  schools(@Req() req: SchoolCapabilityRequest) {
    return this.reads.schools(schoolGrantActor(req));
  }

  @Get('drafts')
  @StoredSchoolCapability(DRAFT, PUBLISH)
  @RequireMfaProof()
  @ApiOperation({ summary: 'List provider operation decision drafts' })
  @ApiOkResponse({ type: OperationDecisionPageDto })
  drafts(
    @Req() req: SchoolCapabilityRequest,
    @Query() query: OperationDecisionListQueryDto,
  ) {
    return this.reads.drafts(schoolGrantActor(req), query);
  }
}

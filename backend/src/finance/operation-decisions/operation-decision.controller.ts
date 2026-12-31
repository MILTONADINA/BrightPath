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
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { RequireMfaProof } from '../../auth/mfa-proof.decorator';
import type { SchoolCapabilityRequest } from '../../auth/role-grants/school-capability.guard';
import {
  StoredSchoolCapability,
  StoredSchoolCapabilityGuard,
} from '../../auth/role-grants/stored-school-capability.guard';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { schoolGrantActor } from '../../common/school-grant-actor.helper';
import {
  OperationDecisionDraftDto,
  OperationDecisionListQueryDto,
  OperationDecisionRevocationDto,
} from './dto/operation-decision.dto';
import { OperationDecisionService } from './operation-decision.service';

const DRAFT = 'finance.governance.provider.draft';
const PUBLISH = 'finance.governance.provider.publish';

/** Feature 75: provider operation decisions of a school. */
@ApiTags('Provider Operation Decisions')
@ApiBearerAuth('supabase-jwt')
@Controller('finance/operation-decisions')
@UseGuards(SupabaseGuard, StoredSchoolCapabilityGuard)
@Throttle({ short: { limit: 5, ttl: 1000 } })
export class OperationDecisionController {
  constructor(private readonly decisions: OperationDecisionService) {}

  @Get()
  @StoredSchoolCapability(DRAFT, PUBLISH)
  @RequireMfaProof()
  @ApiOperation({ summary: 'List provider operation decisions (max 100)' })
  list(
    @Req() req: SchoolCapabilityRequest,
    @Query() query: OperationDecisionListQueryDto,
  ) {
    return this.decisions.list(schoolGrantActor(req), query);
  }

  @Get('school-options')
  @StoredSchoolCapability(DRAFT, PUBLISH)
  @RequireMfaProof()
  @ApiOperation({ summary: 'Schools where the caller holds a decision grant' })
  schools(@Req() req: SchoolCapabilityRequest) {
    return this.decisions.schools(schoolGrantActor(req));
  }

  @Get('drafts')
  @StoredSchoolCapability(DRAFT, PUBLISH)
  @RequireMfaProof()
  @ApiOperation({ summary: 'List provider operation decision drafts' })
  drafts(
    @Req() req: SchoolCapabilityRequest,
    @Query() query: OperationDecisionListQueryDto,
  ) {
    return this.decisions.drafts(schoolGrantActor(req), query);
  }

  @Post('drafts')
  @StoredSchoolCapability(DRAFT)
  @RequireMfaProof()
  @ApiOperation({ summary: 'Draft a provider operation decision' })
  draft(
    @Req() req: SchoolCapabilityRequest,
    @Body() dto: OperationDecisionDraftDto,
  ) {
    return this.decisions.draft(schoolGrantActor(req), dto);
  }

  @Post('drafts/:draftId/publication')
  @StoredSchoolCapability(PUBLISH)
  @RequireMfaProof()
  @ApiOperation({ summary: 'Publish a draft as a second person' })
  publish(
    @Req() req: SchoolCapabilityRequest,
    @Param('draftId', ParseUUIDPipe) draftId: string,
  ) {
    return this.decisions.publish(schoolGrantActor(req), draftId);
  }

  @Post(':id/revocation')
  @StoredSchoolCapability(PUBLISH)
  @RequireMfaProof()
  @ApiOperation({ summary: 'Revoke a provider operation decision' })
  revoke(
    @Req() req: SchoolCapabilityRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: OperationDecisionRevocationDto,
  ) {
    return this.decisions.revoke(schoolGrantActor(req), id, dto.reason);
  }
}

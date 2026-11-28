import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { INSTITUTION_OUTCOMES } from '../common/graph-institution-model-policy-helper';
import { InstitutionModelApprovalsService } from './institution-model-approvals.service';
import { InstitutionModelClaimsService } from './institution-model-claims.service';
import {
  INSTITUTION_MODEL_ROLES,
  institutionActorOf,
} from './institution-model-scope.helper';
import {
  PagedSchoolQueryDto,
  RecordOutcomeApprovalDto,
  RecordSourceClaimDto,
  SchoolScopedDto,
} from './dto/institution-model.dto';
import {
  InstitutionModelClaimReplayReportDto,
  InstitutionModelOutcomeAccessDto,
  InstitutionModelOutcomeApprovalRecordDto,
  InstitutionModelSourceClaimRecordDto,
} from './dto/institution-model-response.dto';

/** BPB-INSTITUTION-MODEL: source claims (FR-002) and outcome approvals (FR-001). */
@ApiTags('Institution model')
@Controller('institution-model')
@UseGuards(SupabaseGuard, RolesGuard)
export class InstitutionModelController {
  constructor(
    private readonly claims: InstitutionModelClaimsService,
    private readonly approvals: InstitutionModelApprovalsService,
  ) {}

  @Post('source-claims')
  @Roles(...INSTITUTION_MODEL_ROLES)
  @ApiOperation({
    summary:
      'Record a source-classified claim; a promotion is refused unless the classification verdict allows it (idempotent by intent_id)',
  })
  @ApiCreatedResponse({ type: InstitutionModelSourceClaimRecordDto })
  recordClaim(
    @Req() req: AuthenticatedRequest,
    @Body() dto: RecordSourceClaimDto,
  ): Promise<InstitutionModelSourceClaimRecordDto> {
    return this.claims.recordClaim(
      institutionActorOf(req, dto.organization_id),
      dto,
    );
  }

  @Get('source-claims/replay')
  @Roles(...INSTITUTION_MODEL_ROLES)
  @ApiOperation({
    summary:
      'Replay the classification verdict over stored claims and list refusals (page size at most 100)',
  })
  @ApiOkResponse({
    type: InstitutionModelClaimReplayReportDto,
    description: 'Scanned count and refused claims only.',
  })
  replayClaims(
    @Req() req: AuthenticatedRequest,
    @Query() query: PagedSchoolQueryDto,
  ) {
    return this.claims.replay(
      institutionActorOf(req, query.organization_id),
      query.limit ?? 50,
      query.page ?? 1,
    );
  }

  @Post('outcome-approvals')
  @Roles(...INSTITUTION_MODEL_ROLES)
  @ApiOperation({
    summary:
      'Record an approval or revocation for exactly one institution outcome (idempotent by intent_id)',
  })
  @ApiCreatedResponse({ type: InstitutionModelOutcomeApprovalRecordDto })
  recordApproval(
    @Req() req: AuthenticatedRequest,
    @Body() dto: RecordOutcomeApprovalDto,
  ): Promise<InstitutionModelOutcomeApprovalRecordDto> {
    return this.approvals.recordApproval(
      institutionActorOf(req, dto.organization_id),
      dto,
    );
  }

  @Get('outcomes/:outcome/access')
  @Roles(...INSTITUTION_MODEL_ROLES)
  @ApiParam({ name: 'outcome', enum: INSTITUTION_OUTCOMES })
  @ApiOperation({
    summary:
      'Access verdict for one outcome; a family-scoped approval never grants it',
  })
  @ApiOkResponse({ type: InstitutionModelOutcomeAccessDto })
  outcomeAccess(
    @Req() req: AuthenticatedRequest,
    @Param('outcome') outcome: string,
    @Query() query: SchoolScopedDto,
  ): Promise<InstitutionModelOutcomeAccessDto> {
    if (!(INSTITUTION_OUTCOMES as readonly string[]).includes(outcome)) {
      throw new BadRequestException('Unknown institution outcome');
    }
    return this.approvals.accessFor(
      institutionActorOf(req, query.organization_id),
      outcome as (typeof INSTITUTION_OUTCOMES)[number],
    );
  }
}

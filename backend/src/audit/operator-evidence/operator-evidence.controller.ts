import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { CohortProfilesAccessService } from '../../cohort-profiles/cohort-profiles-access.service';
import { AbuseBudgetService } from '../../common/abuse-budget/abuse-budget.service';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { requestGrantPrincipalId } from '../../common/request-identity';
import { ProjectedResponse } from '../../common/validation/response-projection';
import { ApiProviderObservabilityService } from '../api-provider-observability.service';
import {
  ApiProviderObservabilityEvidencePageDto,
  ApiProviderObservabilityEvidenceQueryDto,
} from '../dto/api-provider-observability.dto';
import {
  OperatorEvidenceCataloguePageDto,
  OperatorEvidenceCatalogueQueryDto,
  OperatorEvidenceRecordedDto,
  OperatorEvidenceRecordsDto,
  OperatorEvidenceRecordsQueryDto,
  RecordOperatorEvidenceDto,
} from './operator-evidence.dto';
import {
  OPERATOR_EVIDENCE_CAPABILITY,
  OperatorEvidenceService,
} from './operator-evidence.service';

type IdentityRequest = { user?: { sub?: string | null } };

/**
 * Feature 55 US-55.3 / US-55.5: operation evidence, for a platform operator the
 * signed roster names for it and whose stored grant is live. No role label is
 * read and a support session is refused.
 */
@ApiTags('Operations evidence')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description: 'PROFILE.CAPABILITY.NOT_GRANTED or LIFECYCLE.STEP_UP.REQUIRED',
})
@ApiTooManyRequestsResponse({ description: 'ABUSE.BUDGET.EXCEEDED' })
@Controller('audit/operation-evidence')
@UseGuards(SupabaseGuard)
export class OperatorEvidenceController {
  constructor(
    private readonly access: CohortProfilesAccessService,
    private readonly evidenceRecords: OperatorEvidenceService,
    private readonly observability: ApiProviderObservabilityService,
    private readonly budgets: AbuseBudgetService,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Paginated operation evidence and completion state',
    description:
      'Verdicts come only from the deterministic evaluator; nothing is approved or enabled.',
  })
  @ProjectedResponse(ApiProviderObservabilityEvidencePageDto)
  async evidence(
    @Query() query: ApiProviderObservabilityEvidenceQueryDto,
    @Req() req: IdentityRequest,
  ) {
    await this.admit(req);
    await this.meter(req);
    return this.observability.listOperationEvidence(query);
  }

  @Get('catalogue')
  @ApiOperation({ summary: 'The catalogue operation ids, one page' })
  @ProjectedResponse(OperatorEvidenceCataloguePageDto)
  async catalogue(
    @Query() query: OperatorEvidenceCatalogueQueryDto,
    @Req() req: IdentityRequest,
  ) {
    await this.admit(req);
    return this.evidenceRecords.catalogue(query);
  }

  @Get('records')
  @ApiOperation({
    summary: 'One operation: current records and what is missing',
  })
  @ProjectedResponse(OperatorEvidenceRecordsDto)
  async records(
    @Query() query: OperatorEvidenceRecordsQueryDto,
    @Req() req: IdentityRequest,
  ) {
    await this.admit(req);
    return this.evidenceRecords.records(query.operation_id);
  }

  @Post('records')
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @ApiOperation({ summary: 'Record a result digest for the running build' })
  @ProjectedResponse(OperatorEvidenceRecordedDto, { created: true })
  @ApiConflictResponse({ description: 'Stale, unnamed or reused record' })
  @ApiUnprocessableEntityResponse({ description: 'Unknown operation or kind' })
  @ApiResponse({ status: 503, description: 'The build names no commit' })
  async record(
    @Body() dto: RecordOperatorEvidenceDto,
    @Req() req: IdentityRequest,
  ) {
    const actorId = requestGrantPrincipalId(req);
    await this.access.requireOperatorWrite(
      actorId,
      OPERATOR_EVIDENCE_CAPABILITY,
      req,
    );
    return this.evidenceRecords.record(actorId, dto, req);
  }

  private async admit(req: IdentityRequest): Promise<void> {
    await this.access.requirePlatform(
      requestGrantPrincipalId(req),
      OPERATOR_EVIDENCE_CAPABILITY,
    );
  }

  private async meter(req: IdentityRequest): Promise<void> {
    const verdict = await this.budgets.reserve({
      operation: 'ops.evidence.read',
      origin: 'control-plane',
      principalId: requestGrantPrincipalId(req),
    });
    if (!verdict.allowed)
      throw new DomainException(
        ErrorCode.ABUSE_BUDGET_EXCEEDED,
        'Too many requests',
      );
  }
}

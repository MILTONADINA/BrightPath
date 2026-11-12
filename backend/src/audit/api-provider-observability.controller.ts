import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { requestActorId } from '../common/request-identity';
import { AbuseBudgetService } from '../common/abuse-budget/abuse-budget.service';
import {
  ApiProviderObservabilityCapabilityGuard,
  RequireApiProviderObservabilityCapability,
} from './api-provider-observability-capability.guard';
import { ApiProviderObservabilityService } from './api-provider-observability.service';
import {
  ApiProviderObservabilityEvidencePageDto,
  ApiProviderObservabilityEvidenceQueryDto,
  ApiProviderObservabilitySignalSnapshotDto,
} from './dto/api-provider-observability.dto';

type IdentityRequest = {
  user?: { sub?: string | null; tenant_id?: string | null };
};

/**
 * Feature 55 FR-009..FR-013 control-plane reads.
 *
 * `ops.evidence.read` / `ops.signals.read` are control-plane capabilities that
 * no tenant role holds; grants are empty until OWNER-GRANT-001, so both routes
 * currently answer 403. Each read is rate-limited per principal. Responses
 * carry opaque ids and aggregates only.
 */
@ApiTags('Operations evidence')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'OPERATION.NOT_PERMITTED' })
@ApiTooManyRequestsResponse({ description: 'ABUSE.BUDGET.EXCEEDED' })
@Controller()
@UseGuards(SupabaseGuard, RolesGuard, ApiProviderObservabilityCapabilityGuard)
@SkipRoles()
export class ApiProviderObservabilityController {
  constructor(
    private readonly observability: ApiProviderObservabilityService,
    private readonly budgets: AbuseBudgetService,
  ) {}

  @Get('audit/operation-evidence')
  @RequireApiProviderObservabilityCapability('ops.evidence.read')
  @ApiOperation({
    summary: 'Paginated operation evidence and completion state',
    description:
      'Verdicts come only from the deterministic evaluator; nothing is approved or enabled.',
  })
  @ApiOkResponse({ type: ApiProviderObservabilityEvidencePageDto })
  async evidence(
    @Query() query: ApiProviderObservabilityEvidenceQueryDto,
    @Req() req: IdentityRequest,
  ) {
    await this.meter('ops.evidence.read', req);
    return this.observability.listOperationEvidence(query);
  }

  @Get('ops/signals')
  @RequireApiProviderObservabilityCapability('ops.signals.read')
  @ApiOperation({
    summary: 'Redacted production signal snapshot (aggregates only)',
  })
  @ApiOkResponse({ type: ApiProviderObservabilitySignalSnapshotDto })
  async signals(@Req() req: IdentityRequest) {
    await this.meter('ops.signals.read', req);
    return this.observability.signalSnapshot();
  }

  private async meter(operation: string, req: IdentityRequest): Promise<void> {
    const verdict = await this.budgets.reserve({
      operation,
      origin: 'control-plane',
      principalId: requestActorId(req),
    });
    if (!verdict.allowed) {
      throw new DomainException(
        ErrorCode.ABUSE_BUDGET_EXCEEDED,
        'Too many requests',
      );
    }
  }
}

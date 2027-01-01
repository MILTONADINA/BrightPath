import { Controller, Get, Req, UseGuards } from '@nestjs/common';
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
import { ApiProviderObservabilitySignalSnapshotDto } from './dto/api-provider-observability.dto';

type IdentityRequest = {
  user?: { sub?: string | null; tenant_id?: string | null };
};

/**
 * Feature 55 FR-011 control-plane signal read (evidence reads:
 * operator-evidence/operator-evidence.controller.ts).
 *
 * `ops.signals.read` is a control-plane capability that
 * no tenant role holds; grants are empty until OWNER-GRANT-001, so the route
 * currently answers 403. Each read is rate-limited per principal. Responses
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

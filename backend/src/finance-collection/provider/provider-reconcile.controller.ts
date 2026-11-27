import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiHeader,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../../auth/supabase.guard';
import type { RoleScopedRequest } from '../../auth/roles.guard';
import { requireActorId } from '../../common/require-actor-id';
import { requireTenantId } from '../../common/require-tenant-id';
import {
  FinanceCollectionApplicabilityGuard,
  FinanceCollectionRequirement,
} from '../applicability/finance-collection-applicability.guard';
import {
  FinanceCollectionCapabilityGuard,
  RequiresFinanceCollectionCapability,
} from '../finance-collection-capability.guard';
import {
  FinanceCollectionProviderReconcileDto,
  FinanceCollectionProviderReconcileListQueryDto,
  FinanceCollectionProviderReconcilePageDto,
  FinanceCollectionProviderReconcileParamDto,
  FinanceCollectionProviderReconcileResultDto,
} from './dto/provider-reconcile.dto';
import { ProviderReconcileService } from './provider-reconcile.service';
import { FinanceCollectionOperationContractGuard } from '../contracts/finance-collection-operation-contract.guard';

const NO_SCOPE = { tenantWide: false, organizationIds: [] as string[] };

/**
 * FR-026 / US-19.8 reconciliation of indeterminate provider intents. Requires
 * the narrow `finance.provider.reconcile` capability (none is granted:
 * OWNER-GRANT-001 OPEN) and the BP-PAYMENT-RECONCILE-001 row (PENDING global
 * cells), so no path is reachable today. There is no initiate, retry-charge or
 * client-status field here: reconciliation can only read authenticated
 * provider status. The shared IdempotencyInterceptor caches the reconcile
 * response by Idempotency-Key.
 */
@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Finance capability missing' })
@ApiResponse({
  status: 503,
  description: 'Operation not enabled for this school',
})
@Controller('payments/intents')
@FinanceCollectionRequirement('BP-PAYMENT-RECONCILE-001')
@UseGuards(
  FinanceCollectionOperationContractGuard,
  SupabaseGuard,
  FinanceCollectionApplicabilityGuard,
  FinanceCollectionCapabilityGuard,
)
export class ProviderReconcileController {
  constructor(private readonly reconciler: ProviderReconcileService) {}

  @Get()
  @RequiresFinanceCollectionCapability('finance.provider.reconcile')
  @ApiOperation({
    summary:
      'List provider intents in scope by state (default indeterminate); cursor page, max 100',
  })
  @ApiResponse({ status: 200, type: FinanceCollectionProviderReconcilePageDto })
  @ApiResponse({ status: 400, description: 'Invalid query' })
  list(
    @Query() query: FinanceCollectionProviderReconcileListQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.reconciler.list(
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_SCOPE,
      query,
    );
  }

  @Post(':id/reconcile')
  @HttpCode(200)
  @Throttle({ medium: { ttl: 10000, limit: 10 } })
  @RequiresFinanceCollectionCapability('finance.provider.reconcile')
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'The reconcile intent_id; a retry returns the same result',
  })
  @ApiOperation({
    summary:
      'Reconcile one intent from authenticated provider status; never creates a charge',
  })
  @ApiResponse({
    status: 200,
    type: FinanceCollectionProviderReconcileResultDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid input or missing Idempotency-Key',
  })
  @ApiResponse({
    status: 404,
    description: 'Payment intent not found in scope',
  })
  @ApiResponse({ status: 409, description: 'Idempotency conflict' })
  @ApiResponse({ status: 429, description: 'Too many requests' })
  reconcile(
    @Param() params: FinanceCollectionProviderReconcileParamDto,
    @Body() dto: FinanceCollectionProviderReconcileDto,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Req() req: RoleScopedRequest,
  ) {
    return this.reconciler.reconcile(
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_SCOPE,
      requireActorId(req.user?.sub),
      params.id,
      idempotencyKey,
      dto,
    );
  }
}

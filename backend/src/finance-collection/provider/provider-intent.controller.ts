import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  Post,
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
import {
  FinanceCollectionApplicabilityGuard,
  FinanceCollectionRequirement,
} from '../applicability/finance-collection-applicability.guard';
import type { RoleScopedRequest } from '../../auth/roles.guard';
import { requireActorId } from '../../common/require-actor-id';
import { requireTenantId } from '../../common/require-tenant-id';
import {
  FinanceCollectionCapabilityGuard,
  RequiresFinanceCollectionCapability,
} from '../finance-collection-capability.guard';
import {
  FinanceCollectionProviderIntentDto,
  FinanceCollectionProviderIntentParamDto,
  FinanceCollectionProviderIntentResponseDto,
} from './dto/finance-collection-provider.dto';
import { ProviderIntentService } from './provider-intent.service';
import { FinanceCollectionOperationContractGuard } from '../contracts/finance-collection-operation-contract.guard';

const NO_SCOPE = { tenantWide: false, organizationIds: [] as string[] };

/**
 * FR-025 / US-19.6 provider payment intents. Requires the explicit
 * `finance.provider.initiate` capability (none is granted: OWNER-GRANT-001
 * OPEN) AND an admitted provider operation (the register is empty), so no
 * success path is reachable in any environment (FR-005, FR-011). The shared
 * IdempotencyInterceptor caches the response by Idempotency-Key; the service
 * additionally binds that key to the intent in the durable row.
 */
@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description: 'Finance capability missing or provider operation not admitted',
})
@Controller('payments/intents')
@FinanceCollectionRequirement('BP-PAYMENT-INITIATE-001')
@UseGuards(
  FinanceCollectionOperationContractGuard,
  SupabaseGuard,
  FinanceCollectionApplicabilityGuard,
  FinanceCollectionCapabilityGuard,
)
export class ProviderIntentController {
  constructor(private readonly intents: ProviderIntentService) {}

  @Post()
  @HttpCode(201)
  @Throttle({ medium: { ttl: 10000, limit: 10 } })
  @RequiresFinanceCollectionCapability('finance.provider.initiate')
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'Bound to the intent; a retry reproduces the same effect',
  })
  @ApiOperation({
    summary:
      'Reserve and initiate one provider payment (ZERO_OR_ONE); never reports settled from initiation',
  })
  @ApiResponse({
    status: 201,
    type: FinanceCollectionProviderIntentResponseDto,
  })
  @ApiResponse({ status: 400, description: 'Invalid input or refused data' })
  @ApiResponse({ status: 404, description: 'Obligation not found in scope' })
  @ApiResponse({ status: 409, description: 'No headroom or intent conflict' })
  @ApiResponse({
    status: 422,
    description: 'Currency mismatch or closed obligation',
  })
  initiate(
    @Body() dto: FinanceCollectionProviderIntentDto,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Req() req: RoleScopedRequest,
  ) {
    return this.intents.initiate(
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_SCOPE,
      requireActorId(req.user?.sub),
      idempotencyKey,
      dto,
    );
  }

  @Get(':id')
  @RequiresFinanceCollectionCapability('finance.provider.initiate')
  @ApiOperation({ summary: 'Read one payment intent state in scope' })
  @ApiResponse({
    status: 200,
    type: FinanceCollectionProviderIntentResponseDto,
  })
  @ApiResponse({
    status: 404,
    description: 'Payment intent not found in scope',
  })
  read(
    @Param() params: FinanceCollectionProviderIntentParamDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.intents.read(
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_SCOPE,
      params.id,
    );
  }
}

import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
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
  FinanceLedgerAllocateDto,
  FinanceLedgerAllocateResponseDto,
  FinanceLedgerAllocationListQueryDto,
  FinanceLedgerAllocationPageDto,
} from './dto/ledger-allocation.dto';
import { LEDGER_CAPABILITY } from './ledger.constants';
import { FinanceLedgerAllocationService } from './ledger-allocation.service';
import { FinanceCollectionOperationContractGuard } from '../contracts/finance-collection-operation-contract.guard';

const NO_SCOPE = { tenantWide: false, organizationIds: [] as string[] };

/**
 * FR-022 explicit settlement allocation. Every route needs an explicit
 * finance capability; none is granted while OWNER-GRANT-001 is open, so no
 * success path is reachable (FR-005).
 */
@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Finance capability missing' })
@Controller('finance/settlements')
@FinanceCollectionRequirement('BP-PAYMENT-ALLOCATE-001')
@UseGuards(
  FinanceCollectionOperationContractGuard,
  SupabaseGuard,
  FinanceCollectionApplicabilityGuard,
  FinanceCollectionCapabilityGuard,
)
export class FinanceLedgerAllocationController {
  constructor(private readonly allocations: FinanceLedgerAllocationService) {}

  @Post(':id/allocations')
  @HttpCode(201)
  @Throttle({ medium: { ttl: 10000, limit: 30 } })
  @RequiresFinanceCollectionCapability(LEDGER_CAPABILITY.SETTLEMENT_ALLOCATE)
  @ApiOperation({
    summary: 'Allocate a captured or manual settlement to named obligations',
  })
  @ApiResponse({ status: 201, type: FinanceLedgerAllocateResponseDto })
  @ApiResponse({
    status: 404,
    description: 'Settlement or obligation not in scope',
  })
  @ApiResponse({
    status: 409,
    description:
      'Headroom exceeded, settlement not conclusive or intent conflict',
  })
  @ApiResponse({
    status: 422,
    description: 'Currency, learner or payer mismatch, or closed obligation',
  })
  allocate(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: FinanceLedgerAllocateDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.allocations.allocate(
      id,
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_SCOPE,
      requireActorId(req.user?.sub),
      dto,
    );
  }

  @Get(':id/allocations')
  @RequiresFinanceCollectionCapability(LEDGER_CAPABILITY.ADJUSTMENT_READ)
  @ApiOperation({
    summary:
      'List allocation facts of one settlement with its unallocated remainder',
  })
  @ApiResponse({ status: 200, type: FinanceLedgerAllocationPageDto })
  @ApiResponse({ status: 404, description: 'Settlement not in scope' })
  list(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: FinanceLedgerAllocationListQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.allocations.list(
      id,
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_SCOPE,
      query,
    );
  }
}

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
  RequiresFinanceCollectionApproval,
  RequiresFinanceCollectionCapability,
} from '../finance-collection-capability.guard';
import {
  FinanceLedgerAdjustmentDecisionDto,
  FinanceLedgerAdjustmentListQueryDto,
  FinanceLedgerAdjustmentPageDto,
  FinanceLedgerAdjustmentResponseDto,
} from './dto/ledger-credit.dto';
import { FinanceLedgerReversalRequestDto } from './dto/ledger-reversal.dto';
import { LEDGER_CAPABILITY } from './ledger.constants';
import { FinanceLedgerReversalService } from './ledger-reversal.service';
import { FinanceCollectionOperationContractGuard } from '../contracts/finance-collection-operation-contract.guard';

const NO_SCOPE = { tenantWide: false, organizationIds: [] as string[] };

/**
 * FR-028 manual reversals as new ledger transitions. Provider reversals are
 * never accepted here (only from authenticated evidence via the provider
 * seam). The record route needs `finance.reversal.record`; the decision route
 * needs the APPROVE duty of the same list A row, so the approver is not the
 * preparer (LB-06-F04) and recording authority alone can never decide.
 */
@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Finance capability missing' })
@Controller('finance/reversals')
@FinanceCollectionRequirement('BP-PAYMENT-REVERSAL-001')
@UseGuards(
  FinanceCollectionOperationContractGuard,
  SupabaseGuard,
  FinanceCollectionApplicabilityGuard,
  FinanceCollectionCapabilityGuard,
)
export class FinanceLedgerReversalController {
  constructor(private readonly reversals: FinanceLedgerReversalService) {}

  @Post()
  @HttpCode(201)
  @Throttle({ medium: { ttl: 10000, limit: 30 } })
  @RequiresFinanceCollectionCapability(LEDGER_CAPABILITY.REVERSAL_RECORD)
  @ApiOperation({ summary: 'Request one manual reversal of one settlement' })
  @ApiResponse({ status: 201, type: FinanceLedgerAdjustmentResponseDto })
  @ApiResponse({ status: 404, description: 'Settlement not in scope' })
  @ApiResponse({
    status: 409,
    description:
      'Headroom, settlement not conclusive, unwind plan or intent conflict',
  })
  @ApiResponse({ status: 422, description: 'Currency mismatch' })
  request(
    @Body() dto: FinanceLedgerReversalRequestDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.reversals.request(
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_SCOPE,
      requireActorId(req.user?.sub),
      dto,
    );
  }

  @Post(':id/decision')
  @HttpCode(200)
  @Throttle({ medium: { ttl: 10000, limit: 30 } })
  @RequiresFinanceCollectionApproval(LEDGER_CAPABILITY.REVERSAL_RECORD)
  @ApiOperation({
    summary: 'Apply (unwinding planned allocations) or reject a reversal',
  })
  @ApiResponse({ status: 200, type: FinanceLedgerAdjustmentResponseDto })
  @ApiResponse({ status: 403, description: 'Requester cannot decide' })
  @ApiResponse({ status: 404, description: 'Reversal not found in scope' })
  @ApiResponse({
    status: 409,
    description: 'Already decided, headroom, unwind plan or intent conflict',
  })
  decide(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: FinanceLedgerAdjustmentDecisionDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.reversals.decide(
      id,
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_SCOPE,
      requireActorId(req.user?.sub),
      dto,
    );
  }

  @Get()
  @RequiresFinanceCollectionCapability(LEDGER_CAPABILITY.ADJUSTMENT_READ)
  @ApiOperation({ summary: 'List reversal facts in scope (cursor, max 100)' })
  @ApiResponse({ status: 200, type: FinanceLedgerAdjustmentPageDto })
  list(
    @Query() query: FinanceLedgerAdjustmentListQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.reversals.list(
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_SCOPE,
      query,
    );
  }
}

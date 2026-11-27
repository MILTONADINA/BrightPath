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
  FinanceLedgerAdjustmentDecisionDto,
  FinanceLedgerAdjustmentListQueryDto,
  FinanceLedgerAdjustmentPageDto,
  FinanceLedgerAdjustmentResponseDto,
  FinanceLedgerCreditRequestDto,
} from './dto/ledger-credit.dto';
import { LEDGER_CAPABILITY } from './ledger.constants';
import { FinanceLedgerCreditService } from './ledger-credit.service';
import { FinanceCollectionOperationContractGuard } from '../contracts/finance-collection-operation-contract.guard';

const NO_SCOPE = { tenantWide: false, organizationIds: [] as string[] };

/**
 * FR-018 exact credits as distinct ledger facts. No capability is granted
 * while OWNER-GRANT-001 is open, so no success path is reachable (FR-005).
 */
@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Finance capability missing' })
@Controller('finance/credits')
@FinanceCollectionRequirement('BP-INVOICE-CREDIT-001')
@UseGuards(
  FinanceCollectionOperationContractGuard,
  SupabaseGuard,
  FinanceCollectionApplicabilityGuard,
  FinanceCollectionCapabilityGuard,
)
export class FinanceLedgerCreditController {
  constructor(private readonly credits: FinanceLedgerCreditService) {}

  @Post()
  @HttpCode(201)
  @Throttle({ medium: { ttl: 10000, limit: 30 } })
  @RequiresFinanceCollectionCapability(LEDGER_CAPABILITY.CREDIT_APPLY)
  @ApiOperation({ summary: 'Request one exact credit against one obligation' })
  @ApiResponse({ status: 201, type: FinanceLedgerAdjustmentResponseDto })
  @ApiResponse({ status: 404, description: 'Obligation not found in scope' })
  @ApiResponse({ status: 409, description: 'Headroom or intent conflict' })
  @ApiResponse({
    status: 422,
    description: 'Currency or payer mismatch, or closed obligation',
  })
  request(
    @Body() dto: FinanceLedgerCreditRequestDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.credits.request(
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_SCOPE,
      requireActorId(req.user?.sub),
      dto,
    );
  }

  @Post(':id/decision')
  @HttpCode(200)
  @Throttle({ medium: { ttl: 10000, limit: 30 } })
  @RequiresFinanceCollectionCapability(LEDGER_CAPABILITY.CREDIT_APPLY)
  @ApiOperation({
    summary: 'Apply or reject a requested credit (not the requester)',
  })
  @ApiResponse({ status: 200, type: FinanceLedgerAdjustmentResponseDto })
  @ApiResponse({ status: 403, description: 'Requester cannot decide' })
  @ApiResponse({ status: 404, description: 'Credit not found in scope' })
  @ApiResponse({
    status: 409,
    description: 'Already decided, headroom or intent conflict',
  })
  decide(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: FinanceLedgerAdjustmentDecisionDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.credits.decide(
      id,
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_SCOPE,
      requireActorId(req.user?.sub),
      dto,
    );
  }

  @Get()
  @RequiresFinanceCollectionCapability(LEDGER_CAPABILITY.ADJUSTMENT_READ)
  @ApiOperation({ summary: 'List credit facts in scope (cursor, max 100)' })
  @ApiResponse({ status: 200, type: FinanceLedgerAdjustmentPageDto })
  list(
    @Query() query: FinanceLedgerAdjustmentListQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.credits.list(
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_SCOPE,
      query,
    );
  }
}

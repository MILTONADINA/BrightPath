import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../../auth/supabase.guard';
import type { RoleScopedRequest } from '../../auth/roles.guard';
import { requireTenantId } from '../../common/require-tenant-id';
import {
  FinanceCollectionCapabilityGuard,
  RequiresFinanceCollectionCapability,
} from '../finance-collection-capability.guard';
import {
  FinanceLedgerObligationBalanceDto,
  FinanceLedgerReceiptDto,
  FinanceLedgerReconciliationDto,
  FinanceLedgerReconciliationQueryDto,
} from './dto/ledger-read-model.dto';
import { LEDGER_CAPABILITY } from './ledger.constants';
import { FinanceLedgerReadModelService } from './ledger-read-model.service';
import { FinanceCollectionOperationContractGuard } from '../contracts/finance-collection-operation-contract.guard';

const NO_SCOPE = { tenantWide: false, organizationIds: [] as string[] };

/**
 * FR-010 ledger projections: balance and receipt never show settlement before
 * a captured or manual settlement transition exists; reconciliation is per
 * currency. Reads need finance.adjustment.read (none granted: OWNER-GRANT-001).
 */
@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Finance capability missing' })
@Controller('finance/ledger')
@UseGuards(
  FinanceCollectionOperationContractGuard,
  SupabaseGuard,
  FinanceCollectionCapabilityGuard,
)
export class FinanceLedgerReadModelController {
  constructor(private readonly readModel: FinanceLedgerReadModelService) {}

  @Get('obligations/:id/balance')
  @RequiresFinanceCollectionCapability(LEDGER_CAPABILITY.ADJUSTMENT_READ)
  @ApiOperation({ summary: 'Ledger-derived balance of one obligation' })
  @ApiResponse({ status: 200, type: FinanceLedgerObligationBalanceDto })
  @ApiResponse({ status: 404, description: 'Obligation not in scope' })
  balance(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.readModel.balance(
      id,
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_SCOPE,
    );
  }

  @Get('settlements/:id/receipt')
  @RequiresFinanceCollectionCapability(LEDGER_CAPABILITY.ADJUSTMENT_READ)
  @ApiOperation({ summary: 'Receipt projection of one settlement' })
  @ApiResponse({ status: 200, type: FinanceLedgerReceiptDto })
  @ApiResponse({ status: 404, description: 'Settlement not in scope' })
  receipt(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.readModel.receipt(
      id,
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_SCOPE,
    );
  }

  @Get('reconciliation')
  @RequiresFinanceCollectionCapability(LEDGER_CAPABILITY.ADJUSTMENT_READ)
  @ApiOperation({ summary: 'Per-currency ledger reconciliation in scope' })
  @ApiResponse({ status: 200, type: FinanceLedgerReconciliationDto })
  @ApiResponse({ status: 404, description: 'School not in scope' })
  reconciliation(
    @Query() query: FinanceLedgerReconciliationQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.readModel.reconciliation(
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_SCOPE,
      query,
    );
  }
}

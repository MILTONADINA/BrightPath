import {
  Controller,
  Post,
  Delete,
  Param,
  UseGuards,
  Request,
  ParseUUIDPipe,
  HttpCode,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { FinanceLedgerRefundResponseDto } from '../finance-adjustments/dto/finance-refunds-ledger.dto';
import { LegacyRefundDelegationService } from './legacy-refund-delegation.service';
import { settlementCallerArg } from './finance-route-args.helper';
import { disabledOperation } from '../finance-adjustments/legacy/legacy-finance-writer.guard';
import { LegacyFinanceWriterRoute } from '../finance-adjustments/legacy/legacy-finance-writer.decorator';

// ParseUUIDPipe still answers 400 for a malformed {id}, so the released 400
// stays documented on the three delegated transitions (INV-CONTRACT-032).
const INVALID_REFUND_ID = 'The refund id is not a valid UUID';

@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('finance')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinanceRefundsWorkflowController {
  constructor(private readonly ledgerRefunds: LegacyRefundDelegationService) {}

  // FR-029: one ledger decision; the ledger refuses a decider who requested it.
  @Post('refunds/:id/approve')
  @Throttle({ long: { ttl: 60000, limit: 10 } })
  @HttpCode(200)
  @ApiOperation({ summary: 'Approve a requested ledger refund' })
  @ApiOkResponse({ type: FinanceLedgerRefundResponseDto })
  @ApiResponse({ status: 400, description: INVALID_REFUND_ID })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @LegacyFinanceWriterRoute(200)
  async approveRefund(
    @Request() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.ledgerRefunds.decide(settlementCallerArg(req), id, 'apply');
  }

  @Post('refunds/:id/reject')
  @HttpCode(200)
  @ApiOperation({ summary: 'Reject a requested ledger refund' })
  @ApiOkResponse({ type: FinanceLedgerRefundResponseDto })
  @ApiResponse({ status: 400, description: INVALID_REFUND_ID })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @LegacyFinanceWriterRoute(200)
  async rejectRefund(
    @Request() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.ledgerRefunds.decide(settlementCallerArg(req), id, 'reject');
  }

  // FR-029: confirms an already-applied refund; never the approval transition.
  @Post('refunds/:id/process')
  @Throttle({ long: { ttl: 60000, limit: 5 } })
  @HttpCode(200)
  @ApiOperation({ summary: 'Confirm an applied ledger refund' })
  @ApiOkResponse({ type: FinanceLedgerRefundResponseDto })
  @ApiResponse({ status: 400, description: INVALID_REFUND_ID })
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  @LegacyFinanceWriterRoute(200)
  async processRefund(
    @Request() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.ledgerRefunds.confirm(settlementCallerArg(req), id);
  }

  // FR-029 CTO-DEFAULT-2026-11-25: append-only; there is no withdraw or delete.
  @Delete('refunds/:id')
  @ApiOperation({ summary: 'Withdraw a refund (disabled: reject instead)' })
  // The released contract types {id} as a string; keep it (INV-CONTRACT-032).
  @ApiParam({ name: 'id', type: String })
  @ApiResponse({
    status: 404,
    description: 'RELEASE.OPERATION.DISABLED: this operation is not enabled',
  })
  @Roles(UserRole.ADMIN)
  @LegacyFinanceWriterRoute()
  deleteRefund(): never {
    throw disabledOperation();
  }
}

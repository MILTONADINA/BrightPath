import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  UseGuards,
  Request,
  Param,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiParam,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { ReconciliationService } from './reconciliation.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { ReconcilePaymentDto } from './dto/reconcile-payment.dto';
import { MatchPaymentDto } from './dto/match-payment.dto';
import { ReconciliationCreditService } from './reconciliation-credit.service';
import {
  ApplyCreditNoteDto,
  CreditNoteApplicationResponseDto,
  CreditNoteListQueryDto,
  CreditNotePageResponseDto,
} from './dto/credit-note-redemption.dto';
import { requireTenantId } from '../common/require-tenant-id';
import { LegacyFinanceWriterRoute } from '../finance-adjustments/legacy/legacy-finance-writer.decorator';
import { disabledOperation } from '../finance-adjustments/legacy/legacy-finance-writer.guard';

const RECONCILIATION_ROLES = [
  UserRole.ADMIN,
  UserRole.FINANCE,
  UserRole.BURSAR,
] as const;

@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('finance')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinanceReconciliationController {
  constructor(
    private readonly reconciliationService: ReconciliationService,
    private readonly creditNotes: ReconciliationCreditService,
  ) {}

  @Get('credit-notes')
  @ApiOperation({ summary: 'List available credit notes for a student' })
  @ApiOkResponse({ type: CreditNotePageResponseDto })
  @Roles(...RECONCILIATION_ROLES)
  listCreditNotes(
    @Request() req: RoleScopedRequest,
    @Query() query: CreditNoteListQueryDto,
  ) {
    return this.creditNotes.getCreditNotes(
      query.studentId,
      requireTenantId(req.user.tenant_id),
      req.organizationScope,
      query,
    );
  }
  @Post('credit-notes/:creditNoteId/apply')
  @ApiOperation({ summary: 'Idempotently apply a credit note to an invoice' })
  @ApiCreatedResponse({ type: CreditNoteApplicationResponseDto })
  @ApiParam({ name: 'creditNoteId', format: 'uuid' })
  @Roles(...RECONCILIATION_ROLES)
  @LegacyFinanceWriterRoute()
  applyCreditNote(
    @Request() req: RoleScopedRequest,
    @Param('creditNoteId', new ParseUUIDPipe({ version: '4' }))
    creditNoteId: string,
    @Body() dto: ApplyCreditNoteDto,
  ) {
    return this.creditNotes.applyCreditNote(
      creditNoteId,
      dto.invoiceId,
      dto.amount,
      requireTenantId(req.user.tenant_id),
      {
        clientRequestId: dto.clientRequestId,
        actorId: req.user.sub,
        actorScope: req.organizationScope,
      },
    );
  }
  @Get('reconciliation/history')
  @ApiOperation({ summary: 'Get reconciliation history' })
  @Roles(...RECONCILIATION_ROLES)
  getReconciliationHistory(
    @Request() req: RoleScopedRequest,
    @Query('limit') limit?: number,
  ) {
    return this.reconciliationService.getHistory(
      requireTenantId(req.user.tenant_id),
      Number(limit) || 50, // justified: bounded reconciliation-history row count, never money.
      req.organizationScope,
    );
  }
  // FR-028: both legacy explicit writers delegate to the ledger allocation.
  @Post('reconciliation')
  @ApiOperation({ summary: 'Manually reconcile a payment to an invoice' })
  @Roles(...RECONCILIATION_ROLES)
  @LegacyFinanceWriterRoute(201)
  reconcilePaymentManual(
    @Request() req: RoleScopedRequest,
    @Body() dto: ReconcilePaymentDto,
  ) {
    return this.reconciliationService.delegateLegacyAllocation({
      tenantId: requireTenantId(req.user.tenant_id),
      actorId: req.user.sub,
      paymentId: dto.paymentId,
      obligationId: dto.invoiceId,
      amount: dto.amount,
    });
  }
  @Post('reconciliation/auto-match')
  @ApiOperation({ summary: 'Auto-match unreconciled payments' })
  @Roles(...RECONCILIATION_ROLES)
  @LegacyFinanceWriterRoute(201)
  autoMatchPayments(): never {
    // FR-022/FR-028: no approved allocation policy exists; answer the 404.
    throw disabledOperation();
  }
  @Post('reconciliation/match')
  @ApiOperation({ summary: 'Match a payment to an invoice (full amount)' })
  @Roles(...RECONCILIATION_ROLES)
  @LegacyFinanceWriterRoute(201)
  matchPayment(
    @Request() req: RoleScopedRequest,
    @Body() dto: MatchPaymentDto,
  ) {
    return this.reconciliationService.delegateLegacyAllocation({
      tenantId: requireTenantId(req.user.tenant_id),
      actorId: req.user.sub,
      paymentId: dto.paymentId,
      obligationId: dto.invoiceId,
    });
  }
}

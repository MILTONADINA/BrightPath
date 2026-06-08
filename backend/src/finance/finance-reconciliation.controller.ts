import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  UseGuards,
  Request,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { ReconciliationService } from './reconciliation.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { ReconcilePaymentDto } from './dto/reconcile-payment.dto';
import { MatchPaymentDto } from './dto/match-payment.dto';

interface AuthenticatedRequest {
  user: { sub: string; tenant_id?: string };
}

@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@Controller('finance')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinanceReconciliationController {
  constructor(private readonly reconciliationService: ReconciliationService) {}

  @Get('reconciliation/history')
  @ApiOperation({ summary: 'Get reconciliation history' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  getReconciliationHistory(
    @Request() req: AuthenticatedRequest,
    @Query('limit') limit?: number,
  ) {
    return this.reconciliationService.getHistory(
      req.user.tenant_id ?? '',
      Number(limit) || 50,
    );
  }

  @Post('reconciliation')
  @ApiOperation({ summary: 'Manually reconcile a payment to an invoice' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  reconcilePaymentManual(
    @Request() req: AuthenticatedRequest,
    @Body() dto: ReconcilePaymentDto,
  ) {
    return this.reconciliationService.applyPaymentToInvoice(
      dto.paymentId,
      dto.invoiceId,
      dto.amount,
      req.user.tenant_id ?? '',
    );
  }

  @Post('reconciliation/auto-match')
  @ApiOperation({ summary: 'Auto-match unreconciled payments' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  autoMatchPayments(@Request() req: AuthenticatedRequest) {
    return this.reconciliationService.autoMatchAll(req.user.tenant_id ?? '');
  }

  @Post('reconciliation/match')
  @ApiOperation({ summary: 'Match a payment to an invoice (full amount)' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  matchPayment(
    @Request() req: AuthenticatedRequest,
    @Body() dto: MatchPaymentDto,
  ) {
    return this.reconciliationService.matchPaymentToInvoice(
      req.user.sub,
      dto.paymentId,
      dto.invoiceId,
    );
  }
}

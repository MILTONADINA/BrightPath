import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  Req,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiParam,
  ApiQuery,
} from '@nestjs/swagger';
import { Request } from 'express';
import { Prisma } from '@prisma/client';
import { PaymentsService } from './payments.service';
import { FinancePaymentsExtraService } from './finance-payments-extra.service';
import { CreatePendingPaymentDto } from './dto/create-pending-payment.dto';
import { UpdatePaymentDto } from './dto/update-payment.dto';
import { PaymentsQueryDto } from './dto/payments-query.dto';
import { PaymentsExportQueryService } from './payments-export-query.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';

const FIN_ROLES = [UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR];

/**
 * Reconciliation / receipt / pending-payment endpoints.
 *
 * IMPORTANT: this controller is registered BEFORE FinancePaymentsController and
 * FinanceInvoicesController in finance.module so its static routes
 * (payments/unreconciled, payments/check-duplicate, invoices/unreconciled)
 * register ahead of the payments/:id and invoices/:id param routes — otherwise
 * the literal segments would be captured as an id and hit ParseUUIDPipe → 400.
 */
@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@Controller('finance')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinancePaymentsExtraController {
  constructor(
    private readonly payments: PaymentsService,
    private readonly extra: FinancePaymentsExtraService,
    private readonly paymentExports: PaymentsExportQueryService,
  ) {}

  private sub(req: Request): string {
    return req.user?.sub ?? '';
  }

  @Get('payments/unreconciled')
  @Roles(...FIN_ROLES)
  @ApiOperation({
    summary: 'Payments not yet reconciled (status != completed)',
  })
  unreconciledPayments(@Req() req: Request) {
    return this.payments.findUnmatched(this.sub(req));
  }

  @Get('payments/export-page')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  @ApiOperation({ summary: 'List a complete, cursor-paginated payment export' })
  exportPaymentsPage(@Req() req: Request, @Query() query: PaymentsQueryDto) {
    return this.paymentExports.findPage(this.sub(req), query);
  }

  @Get('payments/check-duplicate')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Find an existing payment with the same reference' })
  @ApiQuery({ name: 'transactionId', required: true })
  @ApiQuery({ name: 'paymentMethod', required: false })
  checkDuplicate(
    @Req() req: Request,
    @Query('transactionId') transactionId?: string,
    @Query('paymentMethod') paymentMethod?: string,
  ) {
    return this.extra.findDuplicate(
      this.sub(req),
      transactionId ?? '',
      paymentMethod,
    );
  }

  @Post('payments/pending')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Create a pending payment for an online intent' })
  createPending(@Req() req: Request, @Body() dto: CreatePendingPaymentDto) {
    return this.extra.createPending(this.sub(req), dto);
  }

  @Get('invoices/unreconciled')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Invoices with at least one unreconciled payment' })
  unreconciledInvoices(@Req() req: Request) {
    return this.extra.findUnreconciledInvoices(this.sub(req));
  }

  @Get('invoices/:id/receipts')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Completed payments (receipts) for an invoice' })
  @ApiParam({ name: 'id', format: 'uuid' })
  invoiceReceipts(@Req() req: Request, @Param('id', ParseUUIDPipe) id: string) {
    return this.extra.findReceiptsByInvoice(this.sub(req), id);
  }

  @Patch('payments/:id')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  @ApiOperation({ summary: 'Update a payment' })
  @ApiParam({ name: 'id', format: 'uuid' })
  updatePayment(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePaymentDto,
  ) {
    const { payment_date, metadata, ...rest } = dto;
    const data: Prisma.paymentsUncheckedUpdateInput = {
      ...rest,
      ...(payment_date ? { payment_date: new Date(payment_date) } : {}),
      ...(metadata !== undefined
        ? { metadata: metadata as Prisma.InputJsonValue }
        : {}),
    };
    return this.payments.update(this.sub(req), id, data);
  }
}

import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
  ParseUUIDPipe,
  BadRequestException,
} from '@nestjs/common';
import { isUUID } from 'class-validator';
import { Throttle } from '@nestjs/throttler';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { PaymentsService } from './payments.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { ReconcileWithReceiptDto } from './dto/reconcile-with-receipt.dto';
import { PaymentsQueryDto } from './dto/payments-query.dto';
import { ApiFinancePaymentList } from './finance-list-docs.decorator';
import { ApiReconcilePayment } from './finance-reconcile-docs.decorator';
import { LegacyFinanceWriterRoute } from '../finance-adjustments/legacy/legacy-finance-writer.decorator';

@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@Controller('finance')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinancePaymentsController {
  constructor(private readonly paymentService: PaymentsService) {}
  @Post('payments')
  @Throttle({ long: { ttl: 60000, limit: 5 } })
  @ApiOperation({ summary: 'Record a payment' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR)
  @LegacyFinanceWriterRoute(201)
  createPayment(
    @Request() req: RoleScopedRequest,
    @Body() data: CreatePaymentDto,
  ) {
    return this.paymentService.create(
      req.user.sub,
      data as unknown as Prisma.paymentsUncheckedCreateInput,
      req.organizationScope,
    );
  }
  @Post('payments/:id/reconcile')
  @ApiReconcilePayment()
  @Roles(UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR)
  @LegacyFinanceWriterRoute()
  reconcilePayment(
    @Request() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReconcileWithReceiptDto,
  ) {
    return this.paymentService.reconcile(
      req.user.sub,
      id,
      dto.receiptNumber,
      req.organizationScope,
    );
  }
  @Get('payments')
  @ApiFinancePaymentList()
  @Roles(UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR)
  findAllPayments(
    @Request() req: RoleScopedRequest,
    @Query() query: PaymentsQueryDto,
  ) {
    const pagination = { limit: query.limit ?? 100, after: query.after };
    return this.paymentService.findAll(
      req.user.sub,
      query.student_id,
      query.status,
      query.method,
      query.start_date,
      query.end_date,
      pagination,
      req.organizationScope,
    );
  }
  @Get('payments/recent')
  @ApiOperation({ summary: 'Get recent payments' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR)
  getRecentPayments(
    @Request() req: RoleScopedRequest,
    @Query('limit') limit?: number,
  ) {
    return this.paymentService.findRecent(
      req.user.sub,
      Number(limit) || 10, // justified: bounded recent-row query limit, not money.
      req.organizationScope,
    );
  }

  @Get('payments/by-invoices')
  @ApiOperation({
    summary: 'Payments across a comma-separated invoiceIds list',
  })
  @Roles(
    UserRole.ADMIN,
    UserRole.FINANCE,
    UserRole.BURSAR,
    UserRole.STUDENT,
    UserRole.PARENT,
  )
  getPaymentsByInvoices(
    @Request() req: RoleScopedRequest,
    @Query('invoiceIds') invoiceIds?: string,
  ) {
    const ids = (invoiceIds ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (ids.some((id) => !isUUID(id))) {
      throw new BadRequestException('invoiceIds must be a list of UUIDs');
    }
    return this.paymentService.findByInvoiceIds(
      req.user.sub,
      ids,
      req.authorizedRoles ?? req.userRoles ?? [],
      req.organizationScope,
    );
  }
  @Get('invoices/:id/payments')
  @ApiOperation({ summary: 'Payments recorded against an invoice' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR)
  getInvoicePayments(
    @Request() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.paymentService.findByInvoice(
      req.user.sub,
      id,
      req.organizationScope,
    );
  }

  @Get('payments/:id')
  @ApiOperation({ summary: 'Get a payment by ID' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  findOnePayment(
    @Request() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.paymentService.findOne(req.user.sub, id, req.organizationScope);
  }
}

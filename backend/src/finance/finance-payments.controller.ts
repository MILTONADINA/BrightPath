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
import { RolesGuard } from '../auth/roles.guard';
import { BURSAR_ROLES, Roles, UserRole } from '../auth/roles.decorator';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { ReconcileWithReceiptDto } from './dto/reconcile-with-receipt.dto';
import { PaymentsQueryDto } from './dto/payments-query.dto';

@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@Controller('finance')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinancePaymentsController {
  constructor(private readonly paymentService: PaymentsService) {}

  @Post('payments')
  @Throttle({ long: { ttl: 60000, limit: 5 } })
  @ApiOperation({ summary: 'Record a payment' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE, ...BURSAR_ROLES)
  createPayment(
    @Request() req: AuthenticatedRequest,
    @Body() data: CreatePaymentDto,
  ) {
    return this.paymentService.create(
      req.user.sub,
      data as unknown as Prisma.paymentsUncheckedCreateInput,
    );
  }

  @Post('payments/:id/reconcile')
  @ApiOperation({ summary: 'Reconcile a payment with a receipt' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE, ...BURSAR_ROLES)
  reconcilePayment(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReconcileWithReceiptDto,
  ) {
    return this.paymentService.reconcile(req.user.sub, id, dto.receiptNumber);
  }

  @Get('payments')
  @ApiOperation({ summary: 'List all payments' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE, ...BURSAR_ROLES)
  findAllPayments(
    @Request() req: AuthenticatedRequest,
    @Query() query: PaymentsQueryDto,
  ) {
    return this.paymentService.findAll(
      req.user.sub,
      query.student_id,
      query.status,
      query.method,
      query.start_date,
      query.end_date,
    );
  }

  // Specific routes MUST come before :id to avoid matching 'recent' as an ID
  @Get('payments/recent')
  @ApiOperation({ summary: 'Get recent payments' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  getRecentPayments(
    @Request() req: AuthenticatedRequest,
    @Query('limit') limit?: number,
  ) {
    return this.paymentService.findRecent(req.user.sub, Number(limit) || 10);
  }

  @Get('payments/unmatched')
  @ApiOperation({ summary: 'Get unmatched payments' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  getUnmatchedPayments(@Request() req: AuthenticatedRequest) {
    return this.paymentService.findUnmatched(req.user.sub);
  }

  // Static routes declared before payments/:id so the literal segments aren't
  // captured by the :id param route (which would hit ParseUUIDPipe → 400).
  @Get('payments/by-invoices')
  @ApiOperation({
    summary: 'Payments across a comma-separated invoiceIds list',
  })
  // STUDENT/PARENT are allowed but the service filters the resulting payments
  // to invoices belonging to the caller's OWN/CHILD students (no :studentId
  // param here for ParentChildGuard to act on), so a family cannot read
  // another family's payments by guessing invoice ids in the same tenant.
  @Roles(
    UserRole.ADMIN,
    UserRole.FINANCE,
    UserRole.BURSAR,
    UserRole.STUDENT,
    UserRole.PARENT,
  )
  getPaymentsByInvoices(
    @Request() req: AuthenticatedRequest,
    @Query('invoiceIds') invoiceIds?: string,
  ) {
    const ids = (invoiceIds ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    // Reject malformed ids with a clean 400 instead of leaking a Prisma 500.
    if (ids.some((id) => !isUUID(id))) {
      throw new BadRequestException('invoiceIds must be a list of UUIDs');
    }
    return this.paymentService.findByInvoiceIds(
      req.user.sub,
      ids,
      req.authorizedRoles ?? req.userRoles ?? [],
    );
  }

  @Get('invoices/:id/payments')
  @ApiOperation({ summary: 'Payments recorded against an invoice' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR)
  getInvoicePayments(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.paymentService.findByInvoice(req.user.sub, id);
  }

  @Get('payments/:id')
  @ApiOperation({ summary: 'Get a payment by ID' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  findOnePayment(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.paymentService.findOne(req.user.sub, id);
  }
}

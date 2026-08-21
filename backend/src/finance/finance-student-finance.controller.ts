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
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { PaymentsService } from './payments.service';
import { InvoicesService } from './invoices.service';
import { FinanceStudentsService } from './finance-students.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { VerifyReceiptDto } from './dto/verify-receipt.dto';
import { CreatePaymentPlanDto } from './dto/create-payment-plan.dto';
import { FinancePaginationQueryDto } from './dto/finance-student-pagination-query.dto';

interface AuthenticatedRequest {
  user: { sub: string; tenant_id?: string };
}

@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@Controller('finance')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinanceStudentFinanceController {
  constructor(
    private readonly paymentService: PaymentsService,
    private readonly invoiceService: InvoicesService,
    private readonly studentsService: FinanceStudentsService,
  ) {}

  @Get('students/:studentId/summary')
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: 'Get financial summary for a student' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE, UserRole.STUDENT, UserRole.PARENT)
  async getStudentFinancialSummary(
    @Request() req: AuthenticatedRequest,
    @Param('studentId', ParseUUIDPipe) studentId: string,
  ) {
    // R66: delegate to the canonical getStatement so this summary can NEVER
    // diverge from it. Both totals come from the INVOICE LEDGER over the owing
    // set (Σtotal_amount − Σamount_paid, status notIn cancelled/refunded/draft).
    // The prior split (Σinvoice.total_amount all-status vs Σpayments completed)
    // showed 0 owed after a manual refund (which decrements amount_paid but
    // leaves the payment 'completed') and inflated debt with cancelled/draft
    // invoices — contradicting getStatement for the same student.
    const { data: stmt } = await this.studentsService.getStatement(
      req.user.sub,
      studentId,
    );
    return {
      invoices: stmt.invoices,
      payments: stmt.payments,
      summary: {
        totalInvoiced: stmt.summary.totalInvoiced,
        totalPaid: stmt.summary.totalPaid,
        balance: stmt.summary.totalOutstanding,
        // These three totals sum across EVERY owing invoice, and
        // invoices.currency is per row, so no single denomination describes
        // them. The parent home and fee cards stamped "KSh" on whatever came
        // back; carrying the distinct set lets them render "Mixed currencies"
        // instead of a fabricated amount.
        currencies: stmt.summary.currencies,
        byCurrency: stmt.summary.byCurrency,
      },
    };
  }

  @Get('students/:studentId/invoices')
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: 'Invoices for a student' })
  @Roles(
    UserRole.ADMIN,
    UserRole.FINANCE,
    UserRole.BURSAR,
    UserRole.STUDENT,
    UserRole.PARENT,
  )
  getStudentInvoices(
    @Request() req: AuthenticatedRequest,
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Query() query: FinancePaginationQueryDto,
  ) {
    return this.invoiceService.findAll(
      req.user.sub,
      studentId,
      undefined,
      undefined,
      {
        limit: query.limit ?? 100,
        after: query.after,
      },
    );
  }

  @Get('students/:studentId/invoices/unpaid')
  @ApiOperation({ summary: 'Outstanding invoices for a student' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR)
  getStudentUnpaidInvoices(
    @Request() req: AuthenticatedRequest,
    @Param('studentId', ParseUUIDPipe) studentId: string,
  ) {
    return this.invoiceService.findUnpaidByStudent(req.user.sub, studentId);
  }

  @Post('payments/verify-receipt')
  // SG-29/BDB-13: read-style POST (uniqueness lookup) — 200, not 201.
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify receipt number uniqueness' })
  @Roles(UserRole.ADMIN, UserRole.BURSAR)
  async verifyReceiptUniqueness(
    @Body() dto: VerifyReceiptDto,
    @Request() req: AuthenticatedRequest,
  ) {
    const tenantId = req.user.tenant_id ?? '';
    const isUnique = await this.paymentService.verifyReceiptUniqueness(
      dto.receipt_number,
      tenantId,
    );
    return { unique: isUnique };
  }

  @Post('payment-plans')
  // R55-sib: this write grants PARENT but has no `:studentId` path param, so the
  // round-30 per-student READ sweep never bound a guard to it. dto.studentId is
  // client-supplied — without ParentChildGuard a parent could create an active
  // plan + installment schedule against ANOTHER in-tenant family's child (the
  // service tenant-check blocks cross-tenant but not cross-family). The guard
  // reads body.studentId (its extractStudentId body fallback) and verifies the
  // parent is linked; staff roles (ADMIN/BURSAR, level < 80) pass through.
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: 'Create a payment plan' })
  @Roles(UserRole.ADMIN, UserRole.BURSAR, UserRole.PARENT)
  async createPaymentPlan(
    @Body() dto: CreatePaymentPlanDto,
    @Request() req: AuthenticatedRequest,
  ) {
    const tenantId = req.user.tenant_id ?? '';
    return this.paymentService.createPaymentPlan(tenantId, dto);
  }
}

import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  UseGuards,
  Request,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { PaymentsService } from './payments.service';
import { InvoicesService } from './invoices.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { VerifyReceiptDto } from './dto/verify-receipt.dto';
import { CreatePaymentPlanDto } from './dto/create-payment-plan.dto';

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
  ) {}

  @Get('students/:studentId/summary')
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: 'Get financial summary for a student' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE, UserRole.STUDENT, UserRole.PARENT)
  async getStudentFinancialSummary(
    @Request() req: AuthenticatedRequest,
    @Param('studentId', ParseUUIDPipe) studentId: string,
  ) {
    // R9-06-sib: totalPaid MUST count only settled money. The payments table
    // holds 'pending'/'initiated' rows (every M-Pesa/Stripe/MoMo initiation
    // persists a pending row before settlement) plus 'failed'/'refunded'/'voided'
    // rows; summing those into totalPaid counts un-settled money as paid and
    // understates the outstanding balance staff act on. We fetch a tenant-scoped
    // status:'completed' set for the total (mirrors finance-students.service
    // getStatement + finance-analytics mrr) while the display list still surfaces
    // every status to the user.
    // R62: totalInvoiced MUST mirror that — derive it from an UNBOUNDED
    // tenant+student-scoped invoices aggregate, NOT a reduce over the 100-row
    // findAll display array. A student with >100 lifetime invoices would
    // otherwise sum only the 100 most-recent while totalPaid stays full,
    // understating (and possibly negating) the balance the parent/bursar sees.
    const [invoices, payments, completedPayments, totalInvoiced] =
      await Promise.all([
        this.invoiceService.findAll(req.user.sub, studentId),
        this.paymentService.findAll(req.user.sub, studentId),
        this.paymentService.findAll(req.user.sub, studentId, 'completed'),
        this.invoiceService.sumTotalForStudent(req.user.sub, studentId),
      ]);
    const totalPaid = completedPayments.reduce(
      (sum, pay) => sum + Number(pay.amount || 0),
      0,
    );
    return {
      invoices,
      payments,
      summary: { totalInvoiced, totalPaid, balance: totalInvoiced - totalPaid },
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
  ) {
    return this.invoiceService.findAll(req.user.sub, studentId);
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

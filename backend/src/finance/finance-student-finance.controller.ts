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
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiOkResponse,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { PaymentsService } from './payments.service';
import { InvoicesService } from './invoices.service';
import { FinanceStudentsService } from './finance-students.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import {
  FINANCE_STUDENT_RECORD_ROLES,
  FinanceStudentRecordGuard,
} from './finance-student-record.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { VerifyReceiptDto } from './dto/verify-receipt.dto';
import { CreatePaymentPlanDto } from './dto/create-payment-plan.dto';
import { FinancePaginationQueryDto } from './dto/finance-student-pagination-query.dto';
import { StudentFinancialSummaryResponseDto } from './dto/student-statement-response.dto';
import { requireTenantId } from '../common/require-tenant-id';
import { LegacyFinanceWriterRoute } from '../finance-adjustments/legacy/legacy-finance-writer.decorator';
@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('finance')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinanceStudentFinanceController {
  constructor(
    private readonly paymentService: PaymentsService,
    private readonly invoiceService: InvoicesService,
    private readonly studentsService: FinanceStudentsService,
  ) {}

  @Get('students/:studentId/summary')
  @UseGuards(FinanceStudentRecordGuard)
  @ApiOperation({ summary: 'Get financial summary for a student' })
  @ApiOkResponse({ type: StudentFinancialSummaryResponseDto })
  @Roles(...FINANCE_STUDENT_RECORD_ROLES)
  async getStudentFinancialSummary(
    @Request() req: RoleScopedRequest,
    @Param('studentId', ParseUUIDPipe) studentId: string,
  ) {
    // Delegate to the canonical statement ledger so summary totals cannot drift.
    const { data: stmt } = await this.studentsService.getStatement(
      req.user.sub,
      studentId,
      req.organizationScope,
    );
    return {
      invoices: stmt.invoices,
      payments: stmt.payments,
      summary: {
        totalInvoiced: stmt.summary.totalInvoiced,
        totalPaid: stmt.summary.totalPaid,
        balance: stmt.summary.totalOutstanding,
        // Preserve the per-currency truth for mixed-denomination ledgers.
        currencies: stmt.summary.currencies,
        byCurrency: stmt.summary.byCurrency,
      },
    };
  }
  @Get('students/:studentId/invoices')
  @UseGuards(FinanceStudentRecordGuard)
  @ApiOperation({ summary: 'Invoices for a student' })
  @Roles(...FINANCE_STUDENT_RECORD_ROLES)
  getStudentInvoices(
    @Request() req: RoleScopedRequest,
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
      req.organizationScope,
    );
  }
  @Get('students/:studentId/invoices/unpaid')
  @ApiOperation({ summary: 'Outstanding invoices for a student' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR)
  getStudentUnpaidInvoices(
    @Request() req: RoleScopedRequest,
    @Param('studentId', ParseUUIDPipe) studentId: string,
  ) {
    return this.invoiceService.findUnpaidByStudent(
      req.user.sub,
      studentId,
      req.organizationScope,
    );
  }

  @Post('payments/verify-receipt')
  // SG-29/BDB-13: read-style POST (uniqueness lookup) — 200, not 201.
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify receipt number uniqueness' })
  @Roles(UserRole.ADMIN, UserRole.BURSAR)
  async verifyReceiptUniqueness(
    @Body() dto: VerifyReceiptDto,
    @Request() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    const isUnique = await this.paymentService.verifyReceiptUniqueness(
      dto.receipt_number,
      tenantId,
    );
    return { unique: isUnique };
  }

  @Post('payment-plans')
  // The guard reads dto.studentId as this route has no student path parameter.
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: 'Create a payment plan' })
  @Roles(UserRole.ADMIN, UserRole.BURSAR, UserRole.PARENT)
  @LegacyFinanceWriterRoute(201)
  async createPaymentPlan(
    @Body() dto: CreatePaymentPlanDto,
    @Request() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.paymentService.createPaymentPlan(
      tenantId,
      dto,
      req.organizationScope,
    );
  }
}

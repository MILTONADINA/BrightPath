import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { RelationshipReadPurposes } from '../common/guards/relationship-read-purposes.decorator';
import {
  assertPayerMayReadInvoice,
  payerInvoiceScope,
} from './finance-payer-read-filter.helper';
import { FinancePaymentsExtraService } from './finance-payments-extra.service';
import { FinancePdfService } from './finance-pdf.service';

const RECEIPT_ROLES = [
  UserRole.ADMIN,
  UserRole.FINANCE,
  UserRole.BURSAR,
  UserRole.STUDENT,
  UserRole.PARENT,
];

/** Relationship-scoped aliases for the parent/student receipt workflow. */
@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@Controller('finance/students/:studentId')
@UseGuards(SupabaseGuard, RolesGuard, ParentChildGuard)
// FR-021 (P3 matrix P-02): a guardian keeps the learner summary; a live payer
// purpose is admitted for its delegated obligations only.
@RelationshipReadPurposes('guardian', 'payer')
export class FinanceParentReceiptsController {
  constructor(
    private readonly receipts: FinancePaymentsExtraService,
    private readonly pdf: FinancePdfService,
  ) {}

  @Get('invoices/:invoiceId/receipts')
  @Roles(...RECEIPT_ROLES)
  @ApiOperation({
    summary: 'Receipts for a relationship-scoped student invoice',
  })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  @ApiParam({ name: 'invoiceId', format: 'uuid' })
  list(
    @Req() req: RoleScopedRequest,
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Param('invoiceId', ParseUUIDPipe) invoiceId: string,
  ) {
    assertPayerMayReadInvoice(req, invoiceId);
    return this.receipts.findReceiptsByStudentInvoice(
      req.user.sub,
      studentId,
      invoiceId,
      req.organizationScope,
    );
  }

  @Get('payments/:paymentId/receipt-pdf')
  @Roles(...RECEIPT_ROLES)
  @ApiOperation({
    summary: 'Receipt PDF for a relationship-scoped student payment',
  })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  @ApiParam({ name: 'paymentId', format: 'uuid' })
  pdfForStudent(
    @Req() req: RoleScopedRequest,
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Param('paymentId', ParseUUIDPipe) paymentId: string,
  ) {
    return this.pdf.receiptPdf(
      req.user.sub,
      paymentId,
      req.organizationScope,
      studentId,
      payerInvoiceScope(req),
    );
  }
}

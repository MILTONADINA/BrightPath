import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  ParseUUIDPipe,
  HttpCode,
  Req,
  Headers,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiParam,
  ApiHeader,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { FinancePdfService } from './finance-pdf.service';
import { FinanceEmailService } from './finance-email.service';
import {
  InvoicePdfDto,
  ReceiptPdfDto,
  ReceiptEmailDto,
} from './dto/finance-documents.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { RelationshipReadPurposes } from '../common/guards/relationship-read-purposes.decorator';
import { assertPayerMayReadInvoice } from './finance-payer-read-filter.helper';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireSubscriptionInvoiceResendKey } from './subscription-invoice-resend.helper';
import { requireActorId } from '../common/require-actor-id';

const FIN_ROLES = [UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR];
const SUBSCRIPTION_ROLES = [
  UserRole.ADMIN,
  UserRole.OWNER,
  UserRole.FINANCE,
  UserRole.BURSAR,
];

@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('finance')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinanceDocumentsController {
  constructor(
    private readonly pdf: FinancePdfService,
    private readonly email: FinanceEmailService,
  ) {}

  private sub(req: RoleScopedRequest): string {
    return requireActorId(req.user?.sub);
  }

  @Post('invoices/pdf')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Generate an invoice PDF (base64 data-url)' })
  invoicePdf(@Req() req: RoleScopedRequest, @Body() dto: InvoicePdfDto) {
    return this.pdf.invoicePdf(
      this.sub(req),
      dto.invoiceId,
      undefined,
      req.organizationScope,
    );
  }

  @Get('students/:studentId/invoices/:invoiceId/pdf')
  @UseGuards(ParentChildGuard)
  // FR-021 (P3 P-02): a live payer purpose admits its delegated invoice only.
  @RelationshipReadPurposes('guardian', 'payer')
  @Roles(...FIN_ROLES, UserRole.STUDENT, UserRole.PARENT)
  @ApiOperation({
    summary: 'Download an invoice PDF for a student (parent/student-scoped)',
  })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  @ApiParam({ name: 'invoiceId', format: 'uuid' })
  studentInvoicePdf(
    @Req() req: RoleScopedRequest,
    @Param('studentId', new ParseUUIDPipe()) studentId: string,
    @Param('invoiceId', new ParseUUIDPipe()) invoiceId: string,
  ) {
    assertPayerMayReadInvoice(req, invoiceId);
    return this.pdf.invoicePdf(
      this.sub(req),
      invoiceId,
      studentId,
      req.organizationScope,
    );
  }

  @Post('receipts/pdf')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Generate a receipt PDF (base64 data-url)' })
  receiptPdf(@Req() req: RoleScopedRequest, @Body() dto: ReceiptPdfDto) {
    return this.pdf.receiptPdf(
      this.sub(req),
      dto.paymentId,
      req.organizationScope,
    );
  }

  @Post('receipts/email')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Email a payment receipt' })
  receiptEmail(@Req() req: RoleScopedRequest, @Body() dto: ReceiptEmailDto) {
    return this.email.sendReceiptEmail(
      this.sub(req),
      dto.paymentId,
      dto.recipientEmail,
      req.organizationScope,
    );
  }

  @Post('subscription-invoices/:id/resend')
  @HttpCode(200)
  @Roles(...SUBSCRIPTION_ROLES)
  @ApiOperation({
    summary: "Re-email a subscription invoice to the tenant's billing contact",
  })
  @ApiHeader({
    name: 'idempotency-key',
    required: true,
    description: 'subscription-invoice:<invoice UUID>:<send operation ID>',
  })
  resendSubscriptionInvoice(
    @Req() req: RoleScopedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Headers('idempotency-key') operationKey?: string,
  ) {
    requireSubscriptionInvoiceResendKey(id, operationKey);
    return this.email.resendSubscriptionInvoice(this.sub(req), id);
  }
}

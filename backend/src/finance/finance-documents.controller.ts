import { Controller, Post, Body, Req, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Request } from 'express';
import { FinancePdfService } from './finance-pdf.service';
import { FinanceEmailService } from './finance-email.service';
import {
  InvoicePdfDto,
  ReceiptPdfDto,
  ReceiptEmailDto,
} from './dto/finance-documents.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';

const FIN_ROLES = [UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR];

@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@Controller('finance')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinanceDocumentsController {
  constructor(
    private readonly pdf: FinancePdfService,
    private readonly email: FinanceEmailService,
  ) {}

  private sub(req: Request): string {
    return req.user?.sub ?? '';
  }

  @Post('invoices/pdf')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Generate an invoice PDF (base64 data-url)' })
  invoicePdf(@Req() req: Request, @Body() dto: InvoicePdfDto) {
    return this.pdf.invoicePdf(this.sub(req), dto.invoiceId);
  }

  @Post('receipts/pdf')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Generate a receipt PDF (base64 data-url)' })
  receiptPdf(@Req() req: Request, @Body() dto: ReceiptPdfDto) {
    return this.pdf.receiptPdf(this.sub(req), dto.paymentId);
  }

  @Post('receipts/email')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Email a payment receipt' })
  receiptEmail(@Req() req: Request, @Body() dto: ReceiptEmailDto) {
    return this.email.sendReceiptEmail(
      this.sub(req),
      dto.paymentId,
      dto.recipientEmail,
    );
  }
}

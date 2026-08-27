import { applyDecorators } from '@nestjs/common';
import { ApiOkResponse, ApiOperation } from '@nestjs/swagger';
import {
  InvoiceListPageResponseDto,
  PaymentListPageResponseDto,
} from './dto/finance-list-response.dto';

export const ApiFinanceInvoiceList = () =>
  applyDecorators(
    ApiOperation({ summary: 'List all invoices' }),
    ApiOkResponse({ type: InvoiceListPageResponseDto }),
  );

export const ApiFinancePaymentList = () =>
  applyDecorators(
    ApiOperation({ summary: 'List all payments' }),
    ApiOkResponse({ type: PaymentListPageResponseDto }),
  );

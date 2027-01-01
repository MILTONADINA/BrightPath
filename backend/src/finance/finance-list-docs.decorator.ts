import { applyDecorators } from '@nestjs/common';
import { ApiOkResponse, ApiOperation } from '@nestjs/swagger';
import {
  InvoiceListPageResponseDto,
  PaymentListPageResponseDto,
} from './dto/finance-list-response.dto';
import { StatementStudentPageResponseDto } from './dto/statement-student-page-response.dto';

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

export const ApiPaginatedStatementStudentList = () =>
  applyDecorators(
    ApiOperation({ summary: 'Students with contact details for statements' }),
    ApiOkResponse({ type: StatementStudentPageResponseDto }),
  );

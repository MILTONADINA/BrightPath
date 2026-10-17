import { DECORATORS } from '@nestjs/swagger';
import { FinanceInvoicesController } from './finance-invoices.controller';
import { FinanceStudentsController } from './finance-students.controller';
import { FinanceDashboardController } from './finance-dashboard.controller';
import { FinancialController } from '../financial/financial.controller';
import {
  FinanceStatsResponseDto,
  FinanceSummaryStatsResponseDto,
} from './dto/finance-stats-response.dto';
import {
  StudentFinancialSummaryResponseDto,
  StudentFinancialSummaryTotalsResponseDto,
  StudentStatementResponseDto,
} from './dto/student-statement-response.dto';
import { PaymentPlanSummaryResponseDto } from './dto/payment-plan-summary-response.dto';
import {
  InvoiceListItemResponseDto,
  InvoiceListPageItemDto,
  InvoiceListPageResponseDto,
  PaymentListPageResponseDto,
} from './dto/finance-list-response.dto';
import { FinancePaymentsController } from './finance-payments.controller';
import { FinanceStudentFinanceController } from './finance-student-finance.controller';
import { FinancialInvoicesController } from '../financial/financial-invoices.controller';
import {
  FinancialInvoicePageItemResponseDto,
  FinancialInvoicePageResponseDto,
  FinancialPaymentPageItemResponseDto,
  FinancialPaymentPageResponseDto,
} from '../financial/financial-ledger-response.dto';
import { FinanceGenerationPageMetaDto } from './dto/finance-paged-response.dto';

function responseType(controller: object, handler: string) {
  const prototype = (controller as { prototype: Record<string, unknown> })
    .prototype;
  const responses = Reflect.getMetadata(
    DECORATORS.API_RESPONSE,
    prototype[handler],
  );
  return responses?.['200']?.type;
}

function expectRequiredNullableProperty(dto: object, field: string) {
  const metadata = Reflect.getMetadata(
    DECORATORS.API_MODEL_PROPERTIES,
    (dto as { prototype: object }).prototype,
    field,
  );
  expect(metadata).toMatchObject({ nullable: true });
  expect(metadata?.required).not.toBe(false);
}

describe('finance HTTP response contracts', () => {
  it.each([
    [FinanceInvoicesController, 'findAllInvoices', InvoiceListPageResponseDto],
    [FinancePaymentsController, 'findAllPayments', PaymentListPageResponseDto],
    [FinanceInvoicesController, 'getStats', FinanceStatsResponseDto],
    [FinanceInvoicesController, 'getSummary', FinanceStatsResponseDto],
    [
      FinanceInvoicesController,
      'getSummaryStats',
      FinanceSummaryStatsResponseDto,
    ],
    [FinancialController, 'getFeeStats', FinanceStatsResponseDto],
    [
      FinancialInvoicesController,
      'findAllInvoices',
      FinancialInvoicePageResponseDto,
    ],
    [FinancialController, 'findAllPayments', FinancialPaymentPageResponseDto],
    [FinanceStudentsController, 'statement', StudentStatementResponseDto],
    [
      FinanceStudentFinanceController,
      'getStudentFinancialSummary',
      StudentFinancialSummaryResponseDto,
    ],
    [FinanceDashboardController, 'paymentPlans', PaymentPlanSummaryResponseDto],
  ] as const)(
    '%s.%s publishes a concrete 200 DTO',
    (controller, handler, dto) => {
      expect(responseType(controller, handler)).toBe(dto);
    },
  );

  it.each([
    [InvoiceListItemResponseDto, 'unit_price'],
    [InvoiceListPageItemDto, 'subtotal'],
    [InvoiceListPageItemDto, 'total_amount'],
    [FinanceStatsResponseDto, 'totalInvoiced'],
    [FinanceStatsResponseDto, 'totalCollected'],
    [FinanceStatsResponseDto, 'totalPending'],
    [FinanceSummaryStatsResponseDto, 'totalRevenue'],
    [FinanceSummaryStatsResponseDto, 'totalOutstanding'],
    [StudentFinancialSummaryTotalsResponseDto, 'totalInvoiced'],
    [StudentFinancialSummaryTotalsResponseDto, 'totalPaid'],
    [StudentFinancialSummaryTotalsResponseDto, 'balance'],
  ] as const)('%s.%s is a fixed-2 string contract', (dto, field) => {
    expect(
      Reflect.getMetadata(
        DECORATORS.API_MODEL_PROPERTIES,
        dto.prototype,
        field,
      ),
    ).toMatchObject({ type: String, pattern: '^\\d+\\.\\d{2}$' });
  });

  it.each(['issue_date', 'due_date', 'issued_date'] as const)(
    'invoice page %s documents its emitted ISO date-time',
    (field) => {
      expect(
        Reflect.getMetadata(
          DECORATORS.API_MODEL_PROPERTIES,
          InvoiceListPageItemDto.prototype,
          field,
        ),
      ).toMatchObject({ type: String, format: 'date-time' });
    },
  );

  it.each([
    [FinancialInvoicePageItemResponseDto, 'total_amount'],
    [FinancialPaymentPageItemResponseDto, 'amount'],
  ] as const)(
    '%s.%s publishes exact Decimal money as a string',
    (dto, field) => {
      expect(
        Reflect.getMetadata(
          DECORATORS.API_MODEL_PROPERTIES,
          dto.prototype,
          field,
        ),
      ).toMatchObject({ type: String });
    },
  );

  it.each([
    [InvoiceListItemResponseDto, 'fee_structure_id'],
    [InvoiceListItemResponseDto, 'amount'],
    [InvoiceListItemResponseDto, 'updated_at'],
    [InvoiceListPageItemDto, 'term_id'],
    [InvoiceListPageItemDto, 'discount_amount'],
    [InvoiceListPageItemDto, 'amount_paid'],
    [InvoiceListPageItemDto, 'balance'],
    [InvoiceListPageItemDto, 'notes'],
    [InvoiceListPageItemDto, 'organization_id'],
    [InvoiceListPageItemDto, 'issued_date'],
    [InvoiceListPageItemDto, 'currency'],
    [InvoiceListPageItemDto, 'deleted_at'],
    [InvoiceListPageItemDto, 'terms'],
    [FinancialInvoicePageItemResponseDto, 'discount_amount'],
    [FinancialInvoicePageItemResponseDto, 'amount_paid'],
    [FinancialInvoicePageItemResponseDto, 'organization_id'],
    [FinancialPaymentPageItemResponseDto, 'invoice_id'],
    [FinancialPaymentPageItemResponseDto, 'guardian_id'],
    [FinancialPaymentPageItemResponseDto, 'metadata'],
    [FinancialPaymentPageItemResponseDto, 'invoices'],
  ] as const)(
    '%s.%s is required even when its wire value is null',
    (dto, field) => {
      expect(
        Reflect.getMetadata(
          DECORATORS.API_MODEL_PROPERTIES,
          dto.prototype,
          field,
        ),
      ).toBeDefined();
      expectRequiredNullableProperty(dto, field);
    },
  );

  it.each([
    FinancialInvoicePageResponseDto,
    FinancialPaymentPageResponseDto,
  ] as const)('%s publishes generation-bound page metadata', (dto) => {
    expect(
      Reflect.getMetadata(
        DECORATORS.API_MODEL_PROPERTIES,
        dto.prototype,
        'meta',
      ),
    ).toMatchObject({ type: FinanceGenerationPageMetaDto });
  });
});

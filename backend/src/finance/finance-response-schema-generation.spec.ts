import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import type { SchemaObject } from '@nestjs/swagger/dist/interfaces/open-api-spec.interface';
import {
  StudentStatementResponseDto,
  StudentFinancialSummaryResponseDto,
} from './dto/student-statement-response.dto';
import {
  FeeReminderRulesPageResponseDto,
  RefundPageResponseDto,
  PaymentExportPageResponseDto,
  TermFinancialReportResponseDto,
} from './dto/finance-paged-response.dto';
import {
  InvoiceListPageResponseDto,
  PaymentListPageResponseDto,
} from './dto/finance-list-response.dto';

// This exercises Swagger's actual recursive schema projection. Controller
// binding and emitted HTTP behavior have their separate contract suites.
describe('generated finance response schemas', () => {
  let app: INestApplication;
  let schemas: Record<string, SchemaObject>;
  beforeAll(async () => {
    const module = await Test.createTestingModule({}).compile();
    app = module.createNestApplication();
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder()
        .setTitle('Finance contract proof')
        .setVersion('1')
        .build(),
      {
        extraModels: [
          StudentStatementResponseDto,
          StudentFinancialSummaryResponseDto,
          FeeReminderRulesPageResponseDto,
          RefundPageResponseDto,
          PaymentExportPageResponseDto,
          TermFinancialReportResponseDto,
          InvoiceListPageResponseDto,
          PaymentListPageResponseDto,
        ],
      },
    );
    schemas = document.components!.schemas as Record<string, SchemaObject>;
  });
  afterAll(async () => {
    await app?.close();
  });

  it.each([
    [
      'StudentStatementSnapshotResponseDto',
      'invoices',
      'StudentStatementInvoiceResponseDto',
    ],
    [
      'StudentStatementSnapshotResponseDto',
      'payments',
      'StudentStatementPaymentResponseDto',
    ],
    [
      'StudentStatementSummaryResponseDto',
      'byCurrency',
      'StatementCurrencyTotalResponseDto',
    ],
    [
      'StudentFinancialSummaryResponseDto',
      'invoices',
      'StudentStatementInvoiceResponseDto',
    ],
    [
      'StudentFinancialSummaryResponseDto',
      'payments',
      'StudentStatementPaymentResponseDto',
    ],
    [
      'StudentFinancialSummaryTotalsResponseDto',
      'byCurrency',
      'StatementCurrencyTotalResponseDto',
    ],
    ['FeeReminderRulesPageResponseDto', 'data', 'FeeReminderRuleResponseDto'],
    ['RefundPageResponseDto', 'data', 'RefundPageItemDto'],
    ['PaymentExportPageResponseDto', 'data', 'PaymentExportPageItemDto'],
    [
      'TermFinancialReportResponseDto',
      'currencyTotals',
      'TermCurrencyTotalDto',
    ],
    ['TermFinancialReportResponseDto', 'invoices', 'TermInvoiceResponseDto'],
    ['InvoiceListPageResponseDto', 'data', 'InvoiceListPageItemDto'],
    ['PaymentListPageResponseDto', 'data', 'PaymentExportPageItemDto'],
  ])('resolves %s.%s to concrete array items %s', (parent, property, child) => {
    expect(schemas[parent].properties?.[property]).toEqual({
      type: 'array',
      items: { $ref: `#/components/schemas/${child}` },
    });
    expect(schemas[parent].required).toContain(property);
    expect(schemas[child].type).toBe('object');
    expect(Object.keys(schemas[child].properties ?? {}).length).toBeGreaterThan(
      0,
    );
  });

  it.each([
    ['StudentStatementInvoiceResponseDto', 'total_amount'],
    ['StudentStatementPaymentResponseDto', 'amount'],
    ['StatementCurrencyTotalResponseDto', 'totalPaid'],
    ['StudentFinancialSummaryTotalsResponseDto', 'balance'],
    ['RefundPageItemDto', 'amount'],
    ['PaymentExportPageItemDto', 'amount'],
    ['TermCurrencyTotalDto', 'totalCollected'],
    ['TermInvoiceResponseDto', 'total_amount'],
    ['InvoiceListPageItemDto', 'total_amount'],
  ])(
    'publishes %s.%s as a decimal string for generated clients',
    (parent, property) => {
      const field = schemas[parent].properties?.[property] as SchemaObject;
      expect(field.type).toBe('string');
      expect(field.pattern).toBeDefined();
      expect(new RegExp(field.pattern!).test('90071992547409.91')).toBe(true);
      expect(new RegExp(field.pattern!).test('not-money')).toBe(false);
      expect(schemas[parent].required).toContain(property);
    },
  );

  it('publishes bounded pagination and explicit nullable cursor fields', () => {
    expect(schemas.InvoiceListPageMetaResponseDto.properties).toMatchObject({
      limit: { minimum: 1, maximum: 100 },
      has_more: { type: 'boolean' },
      next_cursor: { type: 'string', nullable: true },
      prev_cursor: { type: 'string', nullable: true },
      timestamp: { type: 'string', format: 'date-time' },
    });
    const invoiceMeta = schemas.InvoiceListPageMetaResponseDto;
    expect(invoiceMeta.properties).not.toHaveProperty('hasMore');
    expect(invoiceMeta.properties).not.toHaveProperty('nextCursor');
    expect(invoiceMeta.properties?.has_more).not.toHaveProperty('deprecated');
    expect(invoiceMeta.properties?.next_cursor).not.toHaveProperty(
      'deprecated',
    );
    expect(invoiceMeta.required).toEqual(
      expect.arrayContaining(['has_more', 'next_cursor']),
    );
    expect(
      schemas.InvoiceListPageMetaResponseDto.properties,
    ).not.toHaveProperty('total');
    expect(
      schemas.InvoiceListPageResponseDto.properties?.success,
    ).toBeDefined();
    expect(schemas.FinanceGenerationPageMetaDto.properties).toMatchObject({
      limit: { minimum: 1, maximum: 100 },
      nextCursor: { type: 'string', nullable: true },
      generation: { type: 'string', pattern: '^[a-f0-9]{32}$' },
    });
    expect(schemas.FinanceGenerationPageMetaDto.required).toEqual(
      expect.arrayContaining([
        'limit',
        'nextCursor',
        'generation',
        'hasMore',
        'total',
      ]),
    );
  });
});

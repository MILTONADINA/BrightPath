import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { BulkImportErrorsQueryDto } from '../../import/dto/bulk-import.dto';
import {
  FinancialInvoiceListQueryDto,
  FinancialPaymentListQueryDto,
} from '../../financial/financial-list-query.dto';
import { PaymentPlanPageQueryDto } from '../../finance/dto/payment-plan-page-query.dto';
import { MessageTemplatePageQueryDto } from '../../finance/dto/message-template-page-query.dto';
import { FeeReminderRulesQueryDto } from '../../finance/dto/fee-reminder-rule.dto';
import { FinanceQuarantinePageQueryDto } from '../../finance/dto/finance-quarantine-page.dto';
import { CreditNoteListQueryDto } from '../../finance/dto/credit-note-redemption.dto';
import { WelfareRecordsQueryDto } from '../../counseling/dto/welfare-records-query.dto';
import { CounselingPageQueryDto } from '../../counseling/dto/counseling-page-query.dto';
import { ListBankTransfersQueryDto } from '../../billing/dto/bank-transfer.dto';
import { AnalyticsPageQueryDto } from '../../analytics/dto/analytics-page-query.dto';
import { AcademicListPageQueryDto } from '../../academic/dto/academic-list-page.dto';
import { WithAssessmentsQueryDto } from '../../grades/dto/with-assessments-query.dto';
import { CappedListQueryDto } from '../../grades/dto/capped-list-query.dto';
import { RoleContextPageQueryDto } from '../../auth/dto/role-context.dto';
import { ImpersonationLogsQueryDto } from '../../auth/dto/auth.dto';
import {
  PlatformPaginationQueryDto,
  PlatformTenantsQueryDto,
} from '../../platform/dto/platform-tenants-query.dto';
import { SupportTicketsQueryDto } from '../../platform/dto/support-tickets-query.dto';
import { TransferRequestsQueryDto } from '../../platform/dto/transfer-requests-query.dto';

type Ctor = new () => object;

/** [class, bounded-count property, value the DTO applies when it is omitted]. */
const BOUNDED: Array<[Ctor, string, number | undefined]> = [
  [BulkImportErrorsQueryDto, 'limit', 50],
  [FinancialInvoiceListQueryDto, 'limit', 100],
  [FinancialPaymentListQueryDto, 'limit', 100],
  [PaymentPlanPageQueryDto, 'limit', undefined],
  [MessageTemplatePageQueryDto, 'limit', undefined],
  [FeeReminderRulesQueryDto, 'limit', undefined],
  [FinanceQuarantinePageQueryDto, 'limit', 25],
  [WelfareRecordsQueryDto, 'limit', 100],
  [CounselingPageQueryDto, 'limit', 100],
  [ListBankTransfersQueryDto, 'limit', 50],
  [AnalyticsPageQueryDto, 'limit', undefined],
  [AcademicListPageQueryDto, 'limit', undefined],
  [WithAssessmentsQueryDto, 'limit', undefined],
  [CappedListQueryDto, 'limit', undefined],
  [RoleContextPageQueryDto, 'take', 50],
  [ImpersonationLogsQueryDto, 'limit', undefined],
  [PlatformPaginationQueryDto, 'limit', 100],
  [PlatformTenantsQueryDto, 'limit', 100],
  [SupportTicketsQueryDto, 'limit', 50],
];

function limitErrors(cls: Ctor, prop: string, value: unknown) {
  const dto = plainToInstance(
    cls,
    { [prop]: value },
    { enableImplicitConversion: false },
  );
  return {
    dto: dto as Record<string, unknown>,
    errors: validateSync(dto, { whitelist: true }).filter(
      (e) => e.property === prop,
    ),
  };
}

describe.each(BOUNDED)('%p page-size contract', (cls, prop, fallback) => {
  it('coerces a query-string count to a number inside 1..100', () => {
    const { dto, errors } = limitErrors(cls, prop, '25');
    expect(errors).toHaveLength(0);
    expect(dto[prop]).toBe(25);
    expect(limitErrors(cls, prop, '100').errors).toHaveLength(0);
  });

  it('refuses zero, an over-cap value and a non-numeric value (no unbounded result set)', () => {
    for (const bad of ['0', '101', 'abc']) {
      expect(limitErrors(cls, prop, bad).errors.length).toBeGreaterThan(0);
    }
  });

  it('applies the declared default when the count is omitted', () => {
    const dto = plainToInstance(cls, {}) as Record<string, unknown>;
    expect(dto[prop]).toBe(fallback);
    expect(
      validateSync(dto, { whitelist: true }).filter((e) => e.property === prop),
    ).toHaveLength(0);
  });
});

describe('other query DTO defaults and filters', () => {
  it('bulk import errors page defaults to 1 and coerces a string page', () => {
    expect(
      (
        plainToInstance(
          BulkImportErrorsQueryDto,
          {},
        ) as BulkImportErrorsQueryDto
      ).page,
    ).toBe(1);
    expect(plainToInstance(BulkImportErrorsQueryDto, { page: '3' }).page).toBe(
      3,
    );
    expect(
      limitErrors(BulkImportErrorsQueryDto, 'page', '0').errors.length,
    ).toBeGreaterThan(0);
  });

  it('transfer requests default to pending and accept only pending|reviewed', () => {
    expect(plainToInstance(TransferRequestsQueryDto, {}).status).toBe(
      'pending',
    );
    expect(
      limitErrors(TransferRequestsQueryDto, 'status', 'reviewed').errors,
    ).toHaveLength(0);
    expect(
      limitErrors(TransferRequestsQueryDto, 'status', 'deleted').errors.length,
    ).toBeGreaterThan(0);
  });

  it('credit-note list requires a v4 student id and bounds the page size', () => {
    const ok = plainToInstance(CreditNoteListQueryDto, {
      studentId: '3f2b8c1e-4d5a-4e6f-8a7b-9c0d1e2f3a4b',
      limit: '10',
    });
    expect(validateSync(ok)).toHaveLength(0);
    expect(ok.limit).toBe(10);
    expect(
      validateSync(
        plainToInstance(CreditNoteListQueryDto, { studentId: 'nope' }),
      ).length,
    ).toBeGreaterThan(0);
  });

  it('quarantine limit keeps a non-digit string as-is so validation rejects it rather than silently coercing', () => {
    expect(
      plainToInstance(FinanceQuarantinePageQueryDto, { limit: '12' }).limit,
    ).toBe(12);
    expect(
      plainToInstance(FinanceQuarantinePageQueryDto, { limit: 7 }).limit,
    ).toBe(7);
    expect(
      plainToInstance(FinanceQuarantinePageQueryDto, { limit: '1.5' }).limit,
    ).toBe('1.5');
    expect(
      limitErrors(FinanceQuarantinePageQueryDto, 'limit', '1.5').errors.length,
    ).toBeGreaterThan(0);
  });
});

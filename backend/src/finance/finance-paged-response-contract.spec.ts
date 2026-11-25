import { DECORATORS } from '@nestjs/swagger';
import { ForbiddenException } from '@nestjs/common';
import { FinanceFeeRemindersController } from './finance-fee-reminders.controller';
import { FinancePaymentsExtraController } from './finance-payments-extra.controller';
import { FinanceReconciliationController } from './finance-reconciliation.controller';
import { FinanceRefundsController } from './finance-refunds.controller';
import { LegacyRefundDelegationService } from './legacy-refund-delegation.service';
import { FinanceReportsController } from './finance-reports.controller';
import {
  CreditNotePageResponseDto,
  CreditNoteResponseDto,
} from './dto/credit-note-redemption.dto';
import {
  FeeReminderRulesPageResponseDto,
  FeeReminderRuleResponseDto,
  PaymentExportPageItemDto,
  PaymentExportPageResponseDto,
  RefundPageItemDto,
  RefundPageResponseDto,
  TermFinancialReportResponseDto,
  TermInvoiceResponseDto,
  RefundPaymentSummaryDto,
} from './dto/finance-paged-response.dto';
import {
  PAYMENT_RESPONSE_METHODS,
  PAYMENT_RESPONSE_STATUSES,
  REFUND_RESPONSE_STATUSES,
} from './dto/payment-response-vocabulary';
import type { RefundsService } from './refunds.service';
import type { RoleScopedRequest } from '../auth/roles.guard';

function expectRequiredNullableProperty(dto: object, field: string) {
  const metadata = Reflect.getMetadata(
    DECORATORS.API_MODEL_PROPERTIES,
    (dto as { prototype: object }).prototype,
    field,
  );
  expect(metadata).toMatchObject({ nullable: true });
  expect(metadata?.required).not.toBe(false);
}

describe('finance paged response contracts', () => {
  it.each([
    [
      FinanceFeeRemindersController,
      'listRules',
      FeeReminderRulesPageResponseDto,
    ],
    [FinanceRefundsController, 'findAllRefunds', RefundPageResponseDto],
    [
      FinancePaymentsExtraController,
      'exportPaymentsPage',
      PaymentExportPageResponseDto,
    ],
    [FinanceReportsController, 'reportByTerm', TermFinancialReportResponseDto],
    [
      FinanceReconciliationController,
      'listCreditNotes',
      CreditNotePageResponseDto,
    ],
  ] as const)(
    '%s.%s publishes a concrete 200 response DTO',
    (controller, handler, dto) => {
      const responses = Reflect.getMetadata(
        DECORATORS.API_RESPONSE,
        controller.prototype[handler],
      );
      expect(responses['200'].type).toBe(dto);
      expect(responses['200'].schema).not.toBeNull();
    },
  );

  it.each([
    [RefundPageItemDto, 'amount'],
    [PaymentExportPageItemDto, 'amount'],
    [TermFinancialReportResponseDto, 'totalExpected'],
    [TermFinancialReportResponseDto, 'totalCollected'],
    [TermFinancialReportResponseDto, 'totalOutstanding'],
    [TermInvoiceResponseDto, 'total_amount'],
    [TermInvoiceResponseDto, 'amount_paid'],
    [CreditNoteResponseDto, 'amount'],
    [CreditNoteResponseDto, 'remaining_balance'],
  ] as const)('%s.%s documents exact fixed-decimal money', (dto, field) => {
    expect(
      Reflect.getMetadata(
        DECORATORS.API_MODEL_PROPERTIES,
        dto.prototype,
        field,
      ),
    ).toMatchObject({ type: String });
  });

  it.each([
    [PaymentExportPageItemDto, 'payment_method', PAYMENT_RESPONSE_METHODS],
    [PaymentExportPageItemDto, 'status', PAYMENT_RESPONSE_STATUSES],
    [RefundPaymentSummaryDto, 'payment_method', PAYMENT_RESPONSE_METHODS],
    [RefundPaymentSummaryDto, 'status', PAYMENT_RESPONSE_STATUSES],
    [RefundPageItemDto, 'status', REFUND_RESPONSE_STATUSES],
  ] as const)(
    '%s.%s publishes the canonical backend vocabulary',
    (dto, field, values) => {
      expect(
        Reflect.getMetadata(
          DECORATORS.API_MODEL_PROPERTIES,
          dto.prototype,
          field,
        ),
      ).toMatchObject({ enum: values });
    },
  );

  it.each([
    [FeeReminderRuleResponseDto, 'created_at'],
    [RefundPageItemDto, 'reason'],
    [RefundPageItemDto, 'refund_method'],
    [RefundPageItemDto, 'requested_by'],
    [RefundPageItemDto, 'approved_by'],
    [RefundPageItemDto, 'processed_date'],
    [RefundPageItemDto, 'deleted_at'],
    [PaymentExportPageItemDto, 'invoice_id'],
    [PaymentExportPageItemDto, 'guardian_id'],
    [PaymentExportPageItemDto, 'payment_reference'],
    [PaymentExportPageItemDto, 'phone_number'],
    [PaymentExportPageItemDto, 'processed_by'],
    [PaymentExportPageItemDto, 'notes'],
    [PaymentExportPageItemDto, 'metadata'],
    [PaymentExportPageItemDto, 'currency'],
    [PaymentExportPageItemDto, 'organization_id'],
    [PaymentExportPageItemDto, 'deleted_at'],
    [PaymentExportPageItemDto, 'invoices'],
    [TermInvoiceResponseDto, 'invoice_number'],
    [TermInvoiceResponseDto, 'status'],
    [TermFinancialReportResponseDto, 'totalExpected'],
    [TermFinancialReportResponseDto, 'totalCollected'],
    [TermFinancialReportResponseDto, 'totalOutstanding'],
    [TermFinancialReportResponseDto, 'currency'],
    [TermFinancialReportResponseDto, 'collectionRate'],
    [CreditNoteResponseDto, 'refund_id'],
    [CreditNoteResponseDto, 'reason'],
    [CreditNoteResponseDto, 'expires_at'],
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

  describe('full-refund controller contract', () => {
    const paymentId = '11111111-1111-4111-8111-111111111111';
    const dto = { payment_id: paymentId, reason: 'Student withdrew' };
    const request = {
      user: { tenant_id: 'tenant-1', sub: 'user-1' },
      organizationScope: { tenantWide: true, organizationIds: [] },
    } as RoleScopedRequest;

    it('requires a tenant and delegates with the payment-bound key', async () => {
      const requestFull = jest.fn().mockResolvedValue({ id: 'refund-1' });
      const controller = new FinanceRefundsController(
        {} as unknown as RefundsService,
        {
          requestFull,
          requestAmount: jest.fn(),
        } as unknown as LegacyRefundDelegationService,
      );

      await expect(
        controller.createFullRefund(
          request,
          dto,
          `refund:${paymentId}:operation1`,
        ),
      ).resolves.toEqual({ id: 'refund-1' });
      expect(requestFull).toHaveBeenCalledWith(
        { user: { sub: 'user-1', tenant_id: 'tenant-1' } },
        dto,
        `refund:${paymentId}:operation1`,
      );
    });

    it('fails closed when the request has no tenant', async () => {
      const controller = new FinanceRefundsController(
        {} as unknown as RefundsService,
        {
          requestFull: jest.fn(),
          requestAmount: jest.fn(),
        } as unknown as LegacyRefundDelegationService,
      );

      await expect(
        controller.createFullRefund(
          {
            ...request,
            user: { ...request.user, tenant_id: undefined },
          } as RoleScopedRequest,
          dto,
          `refund:${paymentId}:operation1`,
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });
});

import { HttpException, HttpStatus } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { FinancialController } from '../financial/financial.controller';
import { FinancePaymentsController } from './finance-payments.controller';
import { FinancePaymentsExtraController } from './finance-payments-extra.controller';
import { FinanceReconciliationController } from './finance-reconciliation.controller';
import { FinanceRefundsController } from './finance-refunds.controller';
import { FinanceRefundsWorkflowController } from './finance-refunds-workflow.controller';
import { FinanceStudentFinanceController } from './finance-student-finance.controller';
import { FinanceDashboardController } from './finance-dashboard.controller';
import {
  LEGACY_LEDGER_WRITER_RETIRED,
  RetiredLegacyLedgerWriterGuard,
} from './retired-legacy-ledger-writer.guard';

/**
 * FR-028: every legacy school-fee money writer that the ledger replaces is wired
 * to the retirement guard. The handler code and its service tests stay in place.
 */
const RETIRED_WRITERS: ReadonlyArray<[string, object, string]> = [
  [
    'POST /finance/payments',
    FinancePaymentsController.prototype,
    'createPayment',
  ],
  [
    'POST /finance/payments/:id/reconcile',
    FinancePaymentsController.prototype,
    'reconcilePayment',
  ],
  [
    'POST /finance/payments/pending',
    FinancePaymentsExtraController.prototype,
    'createPending',
  ],
  [
    'PATCH /finance/payments/:id',
    FinancePaymentsExtraController.prototype,
    'updatePayment',
  ],
  [
    'POST /finance/credit-notes/:id/apply',
    FinanceReconciliationController.prototype,
    'applyCreditNote',
  ],
  [
    'POST /finance/reconciliation',
    FinanceReconciliationController.prototype,
    'reconcilePaymentManual',
  ],
  [
    'POST /finance/reconciliation/auto-match',
    FinanceReconciliationController.prototype,
    'autoMatchPayments',
  ],
  [
    'POST /finance/reconciliation/match',
    FinanceReconciliationController.prototype,
    'matchPayment',
  ],
  [
    'POST /finance/refunds/full',
    FinanceRefundsController.prototype,
    'createFullRefund',
  ],
  ['POST /finance/refunds', FinanceRefundsController.prototype, 'createRefund'],
  [
    'POST /finance/refunds/:id/approve',
    FinanceRefundsWorkflowController.prototype,
    'approveRefund',
  ],
  [
    'POST /finance/refunds/:id/reject',
    FinanceRefundsWorkflowController.prototype,
    'rejectRefund',
  ],
  [
    'POST /finance/refunds/:id/process',
    FinanceRefundsWorkflowController.prototype,
    'processRefund',
  ],
  [
    'DELETE /finance/refunds/:id',
    FinanceRefundsWorkflowController.prototype,
    'deleteRefund',
  ],
  [
    'POST /finance/payment-plans',
    FinanceStudentFinanceController.prototype,
    'createPaymentPlan',
  ],
  [
    'PATCH /finance/payment-plans/:planId/installments/:installmentId',
    FinanceDashboardController.prototype,
    'recordInstallmentPayment',
  ],
  ['POST /financial/payments', FinancialController.prototype, 'recordPayment'],
];

describe('retired legacy school-fee money writers (FR-028)', () => {
  it.each(RETIRED_WRITERS)(
    '%s is wired to the retirement guard',
    (_route, proto, method) => {
      const handler = Reflect.get(proto, method);
      const guards: unknown[] =
        Reflect.getMetadata(GUARDS_METADATA, handler) ?? [];
      expect(guards).toContain(RetiredLegacyLedgerWriterGuard);
    },
  );

  it('answers 410 with the typed code before any handler runs', () => {
    let thrown: unknown;
    try {
      new RetiredLegacyLedgerWriterGuard().canActivate();
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(HttpException);
    const http = thrown as HttpException;
    expect(http.getStatus()).toBe(HttpStatus.GONE);
    expect(http.getResponse()).toMatchObject({
      statusCode: HttpStatus.GONE,
      code: LEGACY_LEDGER_WRITER_RETIRED,
    });
  });
});

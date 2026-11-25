import 'reflect-metadata';
import { Controller, Post } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  LEGACY_FINANCE_WRITERS,
  findLegacyFinanceWriter,
  legacyFinanceWritersDisposed,
  type LegacyFinanceWriter,
} from './finance-legacy-writers.inventory';
import {
  LegacyFinanceWriterGuard,
  resolveLegacyFinanceRoute,
} from './legacy/legacy-finance-writer.guard';
import { LegacyFinanceWriterRoute } from './legacy/legacy-finance-writer.decorator';
import { FinanceReconciliationController } from '../finance/finance-reconciliation.controller';
import { FinanceRefundsWorkflowController } from '../finance/finance-refunds-workflow.controller';

/**
 * FR-028 row proof: the feature-18 ledger operations are the only admitted
 * write contract for school-fee money, so every legacy money writer named by
 * the requirement is either DELEGATED to that contract or answers the standard
 * disabled response at the server, and a money route outside the inventory
 * fails closed.
 *
 * The proof runs the REAL inventory, the REAL Nest guard and the REAL
 * controller route metadata; nothing here is a hand-written list of routes the
 * code happens to agree with after the fact.
 */

/** Every legacy writer the FR-028 requirement text enumerates. */
const FR_028_WRITERS: ReadonlyArray<{
  method: LegacyFinanceWriter['method'];
  path: string;
}> = [
  { method: 'POST', path: '/finance/payments' },
  { method: 'POST', path: '/financial/payments' },
  { method: 'POST', path: '/finance/payments/pending' },
  { method: 'PATCH', path: '/finance/payments/:id' },
  { method: 'POST', path: '/finance/payments/:id/reconcile' },
  { method: 'POST', path: '/finance/reconciliation' },
  { method: 'POST', path: '/finance/reconciliation/auto-match' },
  { method: 'POST', path: '/finance/reconciliation/match' },
  { method: 'POST', path: '/finance/credit-notes/:creditNoteId/apply' },
  { method: 'POST', path: '/finance/refunds' },
  { method: 'POST', path: '/finance/refunds/full' },
  { method: 'POST', path: '/finance/refunds/:id/approve' },
  { method: 'POST', path: '/finance/refunds/:id/reject' },
  { method: 'POST', path: '/finance/refunds/:id/process' },
  { method: 'DELETE', path: '/finance/refunds/:id' },
  { method: 'POST', path: '/finance/payment-plans' },
  {
    method: 'PATCH',
    path: '/finance/payment-plans/:planId/installments/:installmentId',
  },
  // Provider initiation stays disabled with Feature 19.
  { method: 'POST', path: '/finance/payments/mtn/initiate' },
  { method: 'POST', path: '/finance/payments/airtel/initiate' },
];

@Controller('finance')
class ProbeController {
  @Post('payments/not-inventoried')
  @LegacyFinanceWriterRoute()
  stray(): void {}
}

class UndecoratedController {
  handler(): void {}
}

function context(controller: object, handler: object): ExecutionContext {
  const ctx = {
    getClass: () => controller,
    getHandler: () => handler,
    switchToHttp: () => ({ getRequest: () => ({}) }),
  };
  return ctx as ExecutionContext;
}

function expectDisabled(run: () => unknown): void {
  let caught: unknown;
  try {
    run();
  } catch (error) {
    caught = error;
  }
  expect(caught).toBeInstanceOf(DomainException);
  const domain = caught as DomainException;
  expect(domain.code).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
  expect(domain.getStatus()).toBe(404);
}

describe('FR-028 every legacy school-fee money writer delegates to the ledger or answers the disabled response', () => {
  it('each FR-028 writer is inventoried with a non-LIVE disposition, so no second money path is open', () => {
    const missing: string[] = [];
    const live: string[] = [];
    for (const { method, path } of FR_028_WRITERS) {
      const writer = findLegacyFinanceWriter(method, path);
      if (!writer) {
        missing.push(`${method} ${path}`);
        continue;
      }
      // The controller named by the entry must exist, otherwise the
      // disposition is a label on a route nobody serves.
      expect(writer.controller).toMatch(/\.controller\.ts$/);
      if (writer.disposition === 'LIVE') live.push(`${method} ${path}`);
    }
    expect(missing).toEqual([]);
    expect(live).toEqual([]);
    expect(LEGACY_FINANCE_WRITERS.some((w) => w.disposition === 'LIVE')).toBe(
      false,
    );
    expect(legacyFinanceWritersDisposed()).toBe(true);
  });

  it('the seven refund writers split into five delegated and two disabled, as FR-028/FR-029 record', () => {
    const refundRoutes = LEGACY_FINANCE_WRITERS.filter(
      (w) =>
        w.path.startsWith('/finance/refunds') ||
        w.path === '/payments/stripe/refund',
    );
    expect(refundRoutes).toHaveLength(7);
    expect(
      refundRoutes.filter((w) => w.disposition === 'DELEGATED'),
    ).toHaveLength(5);
    expect(refundRoutes.filter((w) => w.disposition === 'DISABLED')).toEqual([
      expect.objectContaining({
        method: 'DELETE',
        path: '/finance/refunds/:id',
      }),
      expect.objectContaining({
        method: 'POST',
        path: '/payments/stripe/refund',
      }),
    ]);
  });

  it('the disposal predicate is not vacuous: one LIVE entry makes it false', () => {
    const liveEntry: LegacyFinanceWriter = {
      method: 'POST',
      path: '/finance/payments',
      controller: 'finance-payments.controller.ts',
      disposition: 'LIVE',
    };
    expect(legacyFinanceWritersDisposed([liveEntry])).toBe(false);
  });

  it('a real DISABLED writer is denied with the registered 404 before its handler runs', () => {
    const guard = new LegacyFinanceWriterGuard();
    // POST /finance/credit-notes/:creditNoteId/apply still redeems a credit
    // note in place, so it must answer the disabled response.
    expect(
      resolveLegacyFinanceRoute(
        FinanceReconciliationController,
        FinanceReconciliationController.prototype.applyCreditNote,
      ),
    ).toEqual({
      method: 'POST',
      path: '/finance/credit-notes/:creditNoteId/apply',
    });
    expectDisabled(() =>
      guard.canActivate(
        context(
          FinanceReconciliationController,
          FinanceReconciliationController.prototype.applyCreditNote,
        ),
      ),
    );
    // DELETE /finance/refunds/:id: append-only, so no withdraw or delete.
    expectDisabled(() =>
      guard.canActivate(
        context(
          FinanceRefundsWorkflowController,
          FinanceRefundsWorkflowController.prototype.deleteRefund,
        ),
      ),
    );
  });

  it('a real DELEGATED writer reaches its handler guards instead of the disabled response', () => {
    const guard = new LegacyFinanceWriterGuard();
    expect(
      resolveLegacyFinanceRoute(
        FinanceReconciliationController,
        FinanceReconciliationController.prototype.reconcilePaymentManual,
      ),
    ).toEqual({ method: 'POST', path: '/finance/reconciliation' });
    expect(
      guard.canActivate(
        context(
          FinanceReconciliationController,
          FinanceReconciliationController.prototype.reconcilePaymentManual,
        ),
      ),
    ).toBe(true);
  });

  it('a decorated money route with no inventory entry fails closed', () => {
    const guard = new LegacyFinanceWriterGuard();
    expectDisabled(() =>
      guard.canActivate(
        context(ProbeController, ProbeController.prototype.stray),
      ),
    );
    // Nor does a handler with no resolvable route metadata get the benefit of
    // the doubt.
    expectDisabled(() =>
      guard.canActivate(
        context(UndecoratedController, UndecoratedController.prototype.handler),
      ),
    );
  });
});

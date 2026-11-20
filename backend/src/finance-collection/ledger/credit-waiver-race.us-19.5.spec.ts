import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Prisma } from '@prisma/client';
import type { FinanceCollectionCapabilityId } from '../../common/capabilities/finance-collection.capabilities';
import { FinanceCollectionCapabilityGuard } from '../finance-collection-capability.guard';
import { FinanceWaiverController } from '../finance-waiver.controller';
import { FinanceWaiverService } from '../finance-waiver.service';
import { FinanceLedgerAllocationService } from './ledger-allocation.service';
import { FinanceLedgerCreditService } from './ledger-credit.service';
import {
  APPROVER,
  INVOICE_A,
  PAYER,
  PREPARER,
  SETTLEMENT,
  TENANT,
  ledgerStore,
  scope,
} from './ledger.spec-helper';

/**
 * US-19.5 (BP-INVOICE-CREDIT-001, BP-INVOICE-WAIVER-001): credits and waivers
 * never impersonate payment. Racing waivers and credits on one obligation
 * conserve exact outstanding value against the ONE shared headroom and leave
 * the original obligation unedited; excess, cross-currency and cross-payer
 * credit is refused; a waiver produces no settlement, payment or amount_paid
 * change; and refund or credit authority never applies a waiver
 * (BP-INVOICE-CREDIT-AC-001, BP-INVOICE-WAIVER-AC-001,
 * BP-BLUEPRINT-0269-R04-AC-001).
 */
const intent = (n: number) =>
  `19051905-1905-4190-8190-${String(n).padStart(12, '0')}`;

function setup(total = '1000.00') {
  const store = ledgerStore();
  store.seedInvoice({ id: INVOICE_A, total });
  return {
    store,
    credits: new FinanceLedgerCreditService(store.prisma as never),
    waivers: new FinanceWaiverService(store.prisma as never),
  };
}

const credit = (
  n: number,
  amount: string,
  extra: Record<string, unknown> = {},
) =>
  ({
    intent_id: intent(n),
    obligation_id: INVOICE_A,
    amount,
    currency: 'KES',
    reason: 'Fee correction',
    ...extra,
  }) as never;

const waiver = (
  n: number,
  amount: string,
  extra: Record<string, unknown> = {},
) =>
  ({
    intent_id: intent(n),
    invoice_id: INVOICE_A,
    amount,
    currency: 'KES',
    reason: 'Bursary committee decision',
    policy_reference: 'school-waiver-policy-v1',
    ...extra,
  }) as never;

/** Requested and applied value still holding the obligation's headroom. */
function held(store: ReturnType<typeof ledgerStore>) {
  const holding = (rows: Array<Record<string, unknown>>) =>
    rows
      .filter((r) => r.status === 'requested' || r.status === 'applied')
      .reduce(
        (acc, r) => acc.plus(r.amount as Prisma.Decimal),
        new Prisma.Decimal(0),
      );
  return holding(store.tx.ledger_adjustments.rows).plus(
    holding(store.tx.finance_waivers.rows),
  );
}

function assertObligationUnedited(store: ReturnType<typeof ledgerStore>) {
  expect(store.tx.invoices.update).not.toHaveBeenCalled();
  expect(store.tx.invoices.updateMany).not.toHaveBeenCalled();
}

describe('US-19.5 racing waivers and credits conserve one headroom', () => {
  it('a concurrent waiver and credit cannot together exceed the outstanding value', async () => {
    const { store, credits, waivers } = setup('1000.00');
    const results = await Promise.allSettled([
      waivers.request(TENANT, scope, PREPARER, waiver(1, '600.00')),
      credits.request(TENANT, scope, PREPARER, credit(2, '600.00')),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const refused = results.find(
      (r) => r.status === 'rejected',
    ) as PromiseRejectedResult;
    expect(refused.reason).toMatchObject({ code: 'FINANCE.HEADROOM.EXCEEDED' });
    expect(held(store).lte(new Prisma.Decimal('1000.00'))).toBe(true);
    assertObligationUnedited(store);
  });

  it('racing applications of a requested waiver and credit both fit exactly and never overrun', async () => {
    const { store, credits, waivers } = setup('1000.00');
    const w = await waivers.request(
      TENANT,
      scope,
      PREPARER,
      waiver(3, '400.00'),
    );
    const c = await credits.request(
      TENANT,
      scope,
      PREPARER,
      credit(4, '600.00'),
    );
    // A third adjuster finds no headroom left while both are still pending.
    await expect(
      credits.request(TENANT, scope, PREPARER, credit(5, '0.01')),
    ).rejects.toMatchObject({ code: 'FINANCE.HEADROOM.EXCEEDED' });
    await Promise.all([
      waivers.decide(w.id, TENANT, scope, APPROVER, {
        intent_id: intent(6),
        decision: 'apply',
      } as never),
      credits.decide(c.id, TENANT, scope, APPROVER, {
        intent_id: intent(7),
        decision: 'apply',
      } as never),
    ]);
    expect(held(store).toFixed(2)).toBe('1000.00');
    assertObligationUnedited(store);
  });

  it('a waiver and a settlement allocation share the same headroom', async () => {
    const { store, waivers } = setup('1000.00');
    store.seedSettlement({ amount: '900.00' });
    await waivers.request(TENANT, scope, PREPARER, waiver(8, '300.00'));
    const allocations = new FinanceLedgerAllocationService(
      store.prisma as never,
    );
    await expect(
      allocations.allocate(SETTLEMENT, TENANT, scope, PREPARER, {
        intent_id: intent(9),
        currency: 'KES',
        lines: [{ obligation_id: INVOICE_A, amount: '700.01' }],
      } as never),
    ).rejects.toMatchObject({ code: 'FINANCE.HEADROOM.EXCEEDED' });
    await expect(
      waivers.request(TENANT, scope, PREPARER, waiver(10, '700.01')),
    ).rejects.toMatchObject({ code: 'FINANCE.HEADROOM.EXCEEDED' });
  });
});

describe('US-19.5 credit refusals', () => {
  it('refuses excess, cross-currency and cross-payer credit', async () => {
    const { credits } = setup('100.00');
    await expect(
      credits.request(TENANT, scope, PREPARER, credit(11, '100.01')),
    ).rejects.toMatchObject({
      code: 'FINANCE.HEADROOM.EXCEEDED',
    });
    await expect(
      credits.request(
        TENANT,
        scope,
        PREPARER,
        credit(12, '10.00', { currency: 'TZS' }),
      ),
    ).rejects.toMatchObject({ code: 'FINANCE.CURRENCY.MISMATCH' });
    await expect(
      credits.request(
        TENANT,
        scope,
        PREPARER,
        credit(13, '10.00', { payer_ref: PAYER }),
      ),
    ).rejects.toMatchObject({ code: 'FINANCE.PAYER.MISMATCH' });
  });

  it('refuses a cross-currency waiver', async () => {
    const { waivers } = setup('100.00');
    await expect(
      waivers.request(
        TENANT,
        scope,
        PREPARER,
        waiver(14, '10.00', { currency: 'UGX' }),
      ),
    ).rejects.toMatchObject({ code: 'FINANCE.CURRENCY.MISMATCH' });
  });
});

describe('US-19.5 a waiver never impersonates payment or settlement', () => {
  it('an applied waiver creates no settlement, allocation, payment or amount_paid change', async () => {
    const { store, waivers } = setup('1000.00');
    const w = await waivers.request(
      TENANT,
      scope,
      PREPARER,
      waiver(15, '250.00'),
    );
    const applied = await waivers.decide(w.id, TENANT, scope, APPROVER, {
      intent_id: intent(16),
      decision: 'apply',
    } as never);
    expect(applied).toMatchObject({ kind: 'waiver', status: 'applied' });
    expect(store.tx.collection_settlements.rows).toHaveLength(0);
    expect(store.tx.ledger_allocations.rows).toHaveLength(0);
    expect(store.tx.payments.create).not.toHaveBeenCalled();
    expect(store.tx.payments.update).not.toHaveBeenCalled();
    expect(store.tx.payments.updateMany).not.toHaveBeenCalled();
    assertObligationUnedited(store);
    const invoice = await store.tx.invoices.findFirst({
      where: { id: INVOICE_A, tenant_id: TENANT },
    });
    expect((invoice?.amount_paid as Prisma.Decimal).toFixed(2)).toBe('0.00');
  });

  it('the requester of a waiver cannot apply it', async () => {
    const { waivers } = setup('1000.00');
    const w = await waivers.request(
      TENANT,
      scope,
      PREPARER,
      waiver(17, '10.00'),
    );
    await expect(
      waivers.decide(w.id, TENANT, scope, PREPARER, {
        intent_id: intent(18),
        decision: 'apply',
      } as never),
    ).rejects.toMatchObject({ code: 'FINANCE.SEPARATION_OF_DUTIES' });
  });
});

describe('US-19.5 a waiver cannot reuse refund or credit authority', () => {
  const ACTOR = '61616161-6161-4161-8161-616161616161';

  function guardHolding(held: readonly FinanceCollectionCapabilityId[]) {
    const capability = {
      organizationsWith: jest.fn(
        async (_t: string, _a: string, id: FinanceCollectionCapabilityId) =>
          held.includes(id) ? ['22222222-2222-4222-8222-222222222222'] : [],
      ),
    };
    return new FinanceCollectionCapabilityGuard(
      new Reflector(),
      capability as never,
    );
  }

  const contextFor = (handler: (...args: never[]) => unknown) =>
    ({
      getHandler: () => handler,
      getClass: () => FinanceWaiverController,
      switchToHttp: () => ({
        getRequest: () => ({ user: { tenant_id: TENANT, sub: ACTOR } }),
      }),
    }) as never;

  it.each([
    [
      'refund request and approval',
      ['finance.refund.request', 'finance.refund.approve'],
    ],
    ['credit application', ['finance.credit.apply']],
    [
      'refund, credit and reversal together',
      [
        'finance.refund.approve',
        'finance.credit.apply',
        'finance.reversal.record',
      ],
    ],
  ] as const)(
    'an actor holding only %s cannot request or apply a waiver',
    async (_label, held) => {
      const guard = guardHolding(held);
      await expect(
        guard.canActivate(
          contextFor(FinanceWaiverController.prototype.request),
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      await expect(
        guard.canActivate(contextFor(FinanceWaiverController.prototype.decide)),
      ).rejects.toBeInstanceOf(ForbiddenException);
    },
  );

  it('the waiver capability itself is what the waiver routes require', async () => {
    const guard = guardHolding(['finance.waiver.apply']);
    await expect(
      guard.canActivate(contextFor(FinanceWaiverController.prototype.request)),
    ).resolves.toBe(true);
    await expect(
      guard.canActivate(contextFor(FinanceWaiverController.prototype.decide)),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});

describe('BP-INVOICE-CREDIT-001 BP-INVOICE-WAIVER-001 US-19.5 credits and waivers conserve one headroom without impersonating payment', () => {
  it('BP-INVOICE-CREDIT-001 BP-INVOICE-WAIVER-001 US-19.5 a rejected credit returns its headroom to a later waiver, the applied waiver holds it exactly, and no settlement, allocation or obligation edit ever appears', async () => {
    const { store, credits, waivers } = setup('1000.00');
    const c = await credits.request(
      TENANT,
      scope,
      PREPARER,
      credit(41, '1000.00'),
    );
    expect(held(store).toFixed(2)).toBe('1000.00');
    await expect(
      waivers.request(TENANT, scope, PREPARER, waiver(42, '0.01')),
    ).rejects.toMatchObject({
      code: 'FINANCE.HEADROOM.EXCEEDED',
    });
    await credits.decide(c.id, TENANT, scope, APPROVER, {
      intent_id: intent(43),
      decision: 'reject',
      reason: 'No',
    } as never);
    expect(held(store).toFixed(2)).toBe('0.00');
    const w = await waivers.request(
      TENANT,
      scope,
      PREPARER,
      waiver(44, '1000.00'),
    );
    await waivers.decide(w.id, TENANT, scope, APPROVER, {
      intent_id: intent(45),
      decision: 'apply',
    } as never);
    expect(held(store).toFixed(2)).toBe('1000.00');
    await expect(
      credits.request(TENANT, scope, PREPARER, credit(46, '0.01')),
    ).rejects.toMatchObject({
      code: 'FINANCE.HEADROOM.EXCEEDED',
    });
    // Neither is cash: no settlement, allocation or payment was created.
    expect(store.tx.collection_settlements.rows).toHaveLength(0);
    expect(store.tx.ledger_allocations.rows).toHaveLength(0);
    assertObligationUnedited(store);
  });
});

import { ConflictException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  MobileMoneySettlementDto,
  MobileMoneySettlementKind,
  MobileMoneySettlementProvider,
} from './dto/mobile-money-settlement.dto';
import {
  settleFeePaymentInTransaction,
  settleSubscriptionPaymentInTransaction,
} from './mobile-money-settlement.queries';
import { persistCanonicalMobileMoneyReceipt } from './mobile-money-receipt.helper';
import { lockAndAssertPaymentRelations } from './finance-exact-relation-guard.helper';
import { FinanceRelationIntegrityException } from './finance-relation-integrity-preflight.helper';
import {
  committedAidHeadroomTables,
  emptyObligationHeadroomTables,
} from '../common/testing/empty-obligation-headroom.spec-helper';

jest.mock('./mobile-money-receipt.helper', () => ({
  persistCanonicalMobileMoneyReceipt: jest.fn(),
}));
jest.mock('./finance-exact-relation-guard.helper', () => ({
  lockAndAssertInvoiceRelations: jest.fn().mockResolvedValue(undefined),
  lockAndAssertPaymentRelations: jest.fn().mockResolvedValue(undefined),
}));

const PAYMENT_ID = '11111111-1111-4111-8111-111111111111';
const TENANT_ID = '22222222-2222-4222-8222-222222222222';
const INVOICE_ID = '33333333-3333-4333-8333-333333333333';
const PROVIDER_REFERENCE = 'provider_reference_123';
const receiptWriter = jest.mocked(persistCanonicalMobileMoneyReceipt);
const relationGuard = jest.mocked(lockAndAssertPaymentRelations);
const emptyReversal = {
  allocations: 0n,
  valid_allocations: 0n,
  allocation_invoices: 0n,
  owned_invoices: 0n,
  reversed_invoices: 0n,
  deleted_allocations: 0n,
  direct_targets: 0n,
  exact_direct_targets: 0n,
  metadata_targets: 0n,
  exact_metadata_targets: 0n,
  neutralized_metadata_targets: 0n,
  overpayment_targets: 0n,
  identity_duplicates: 0n,
};
const exactReversal = {
  allocations: 1n,
  valid_allocations: 1n,
  allocation_invoices: 1n,
  owned_invoices: 1n,
  reversed_invoices: 1n,
  deleted_allocations: 1n,
  direct_targets: 0n,
  exact_direct_targets: 0n,
  metadata_targets: 0n,
  exact_metadata_targets: 0n,
  neutralized_metadata_targets: 0n,
  overpayment_targets: 0n,
  identity_duplicates: 0n,
};

const pendingFee = {
  id: PAYMENT_ID,
  invoice_id: INVOICE_ID,
  status: 'pending',
  tenant_id: TENANT_ID,
  student_id: '44444444-4444-4444-8444-444444444444',
  guardian_id: null,
  processed_by: '55555555-5555-4555-8555-555555555555',
  payment_method: 'airtel_money',
  payment_reference: PROVIDER_REFERENCE,
  amount: '125.00',
  currency: 'KES',
};

function dto(kind: MobileMoneySettlementKind): MobileMoneySettlementDto {
  return Object.assign(new MobileMoneySettlementDto(), {
    kind,
    provider:
      kind === MobileMoneySettlementKind.FEE
        ? MobileMoneySettlementProvider.AIRTEL
        : MobileMoneySettlementProvider.MTN,
    payment_id: PAYMENT_ID,
    tenant_id: TENANT_ID,
    provider_reference: PROVIDER_REFERENCE,
    processed_at: '2026-08-24T20:00:00.000Z',
    provider_amount:
      kind === MobileMoneySettlementKind.FEE ? '125.00' : '100.00',
    provider_currency: kind === MobileMoneySettlementKind.FEE ? 'KES' : 'USD',
    metadata: { provider: 'airtel' },
  });
}

type RawQuery = { text: string; values: unknown[] };

/** The obligation facts the aid-aware capture check reads (INV-MONEY-043). */
const invoiceHeadroomFacts = {
  total_amount: '1000.00',
  amount_paid: '0.00',
  organization_id: 'school-1',
};

function fakeTx(...results: unknown[][]) {
  const queue = [...results];
  const query = jest.fn(async (_sql: RawQuery) => queue.shift() ?? []);
  return {
    tx: {
      ...emptyObligationHeadroomTables(),
      $queryRaw: query,
    } as unknown as Prisma.TransactionClient,
    query,
  };
}

function calls(query: jest.Mock): RawQuery[] {
  return query.mock.calls.map(([sql]) => sql as RawQuery);
}

function expectScoped(sql: RawQuery, ...identifiers: string[]) {
  expect(sql.text).toContain('tenant_id');
  expect(sql.values).toContain(TENANT_ID);
  for (const identifier of identifiers)
    expect(sql.values).toContain(identifier);
}

describe('applied-schema mobile-money settlement queries', () => {
  beforeEach(() => {
    receiptWriter.mockReset().mockResolvedValue();
    relationGuard.mockReset().mockResolvedValue();
  });

  it('returns unchanged when the exact tenant/payment row is absent or non-success terminal', async () => {
    const missing = fakeTx([]);
    await expect(
      settleFeePaymentInTransaction(
        missing.tx,
        dto(MobileMoneySettlementKind.FEE),
      ),
    ).resolves.toBe('unchanged');
    expectScoped(calls(missing.query)[0], PAYMENT_ID);

    const terminal = fakeTx([{ ...pendingFee, status: 'refunded' }]);
    await expect(
      settleFeePaymentInTransaction(
        terminal.tx,
        dto(MobileMoneySettlementKind.FEE),
      ),
    ).resolves.toBe('unchanged');
    expect(terminal.query).toHaveBeenCalledTimes(1);
  });

  it('rejects a same-reference payment owned by another provider before any write or reversal', async () => {
    const fake = fakeTx([{ ...pendingFee, payment_method: 'mpesa' }]);
    await expect(
      settleFeePaymentInTransaction(
        fake.tx,
        dto(MobileMoneySettlementKind.FEE),
      ),
    ).rejects.toThrow(
      'Provider settlement does not own the locked payment method',
    );
    expect(fake.query).toHaveBeenCalledTimes(1);
  });

  it('atomically credits and allocates one pending fee payment', async () => {
    const fake = fakeTx(
      [pendingFee],
      [
        {
          id: INVOICE_ID,
          status: 'pending',
          no_balance: false,
          exceeds_balance: false,
          ...invoiceHeadroomFacts,
        },
      ],
      [{ id: INVOICE_ID }],
      [{ id: 'allocation-id' }],
      [{ id: PAYMENT_ID }],
      [{ consistent: true }],
    );

    await expect(
      settleFeePaymentInTransaction(
        fake.tx,
        dto(MobileMoneySettlementKind.FEE),
      ),
    ).resolves.toBe('settled');

    const statements = calls(fake.query);
    expect(statements).toHaveLength(6);
    for (const [index, statement] of statements.entries()) {
      index === 2 || index === 3
        ? expectScoped(statement, INVOICE_ID)
        : expectScoped(statement, PAYMENT_ID);
    }
    expect(statements[1].values).toContain(INVOICE_ID);
    expect(statements[2].text).toContain('UPDATE public.invoices');
    expectScoped(statements[2], INVOICE_ID);
    expect(statements[3].text).toContain(
      'INSERT INTO public.payment_allocations',
    );
    expectScoped(statements[3], INVOICE_ID);
    expect(statements[4].text).toContain("status = 'pending'");
    expect(statements[4].text).toContain(
      "COALESCE(payment.metadata, '{}'::jsonb)",
    );
    expectScoped(statements[4], INVOICE_ID);
    expect(statements[5].text).toContain("payment.status = 'completed'");
    expect(receiptWriter).toHaveBeenCalledWith(
      fake.tx,
      expect.anything(),
      pendingFee,
    );
    expect(relationGuard).toHaveBeenCalledWith(fake.tx, {
      tenantId: TENANT_ID,
      paymentId: PAYMENT_ID,
      context: 'Provider fee settlement payment',
    });
  });

  it('merges callback metadata without erasing the locked payment metadata', async () => {
    const fake = fakeTx(
      [{ ...pendingFee, invoice_id: null }],
      [emptyReversal],
      [{ id: PAYMENT_ID }],
    );

    await settleFeePaymentInTransaction(
      fake.tx,
      dto(MobileMoneySettlementKind.FEE),
    );

    const write = calls(fake.query)[2];
    expect(write.text).toContain("COALESCE(payment.metadata, '{}'::jsonb)");
    expect(write.text).toContain('||');
  });

  it('rolls the settlement back when its credited receipt cannot persist', async () => {
    receiptWriter.mockRejectedValueOnce(new Error('tagged receipt outage'));
    const fake = fakeTx(
      [pendingFee],
      [
        {
          id: INVOICE_ID,
          status: 'pending',
          no_balance: false,
          exceeds_balance: false,
          ...invoiceHeadroomFacts,
        },
      ],
      [{ id: INVOICE_ID }],
      [{ id: 'allocation-id' }],
    );

    await expect(
      settleFeePaymentInTransaction(
        fake.tx,
        dto(MobileMoneySettlementKind.FEE),
      ),
    ).rejects.toThrow('tagged receipt outage');
    expect(fake.query).toHaveBeenCalledTimes(4);
  });

  it('does not enqueue a second receipt for the same terminal payment replay', async () => {
    const first = fakeTx(
      [pendingFee],
      [
        {
          id: INVOICE_ID,
          status: 'pending',
          no_balance: false,
          exceeds_balance: false,
          ...invoiceHeadroomFacts,
        },
      ],
      [{ id: INVOICE_ID }],
      [{ id: 'allocation-id' }],
      [{ id: PAYMENT_ID }],
      [{ consistent: true }],
    );
    const replay = fakeTx(
      [{ ...pendingFee, status: 'completed' }],
      [{ consistent: true }],
    );

    await expect(
      settleFeePaymentInTransaction(
        first.tx,
        dto(MobileMoneySettlementKind.FEE),
      ),
    ).resolves.toBe('settled');
    await expect(
      settleFeePaymentInTransaction(
        replay.tx,
        dto(MobileMoneySettlementKind.FEE),
      ),
    ).resolves.toBe('settled');
    expect(receiptWriter).toHaveBeenCalledTimes(1);
  });

  it('reverses completed fee allocations before quarantining a provider amount mismatch', async () => {
    const request = dto(MobileMoneySettlementKind.FEE);
    request.provider_amount = '100.00';
    const replay = fakeTx(
      [{ ...pendingFee, status: 'completed' }],
      [exactReversal],
      [{ id: PAYMENT_ID }],
    );

    await expect(
      settleFeePaymentInTransaction(replay.tx, request),
    ).resolves.toBe('quarantined');

    const statements = calls(replay.query);
    expect(statements).toHaveLength(3);
    expect(statements[1].text).toContain('UPDATE public.invoices');
    expect(statements[1].text).toContain(
      'DELETE FROM public.payment_allocations',
    );
    expect(statements[2].text).toContain('invoice_id = NULL');
    expect(statements[2].values).toContain('provider_payment_amount_mismatch');
    expect(statements[2].values).toContain('100.00');
    expect(relationGuard).toHaveBeenCalledWith(replay.tx, {
      tenantId: TENANT_ID,
      paymentId: PAYMENT_ID,
      context: 'Provider fee settlement replay',
    });
  });

  it('quarantines a pending fee row whose local currency contradicts provider truth', async () => {
    const request = dto(MobileMoneySettlementKind.FEE);
    request.provider_currency = 'UGX';
    const pending = fakeTx([pendingFee], [emptyReversal], [{ id: PAYMENT_ID }]);

    await expect(
      settleFeePaymentInTransaction(pending.tx, request),
    ).resolves.toBe('quarantined');

    expect(pending.query).toHaveBeenCalledTimes(3);
    expect(calls(pending.query)[2].values).toContain(
      'provider_payment_currency_mismatch',
    );
    expect(calls(pending.query)[2].values).toContain('UGX');
    expect(receiptWriter).not.toHaveBeenCalled();
  });

  it('quarantines a superficial completed replay with missing credit constituents', async () => {
    const replay = fakeTx(
      [{ ...pendingFee, status: 'completed' }],
      [{ consistent: false }],
      [exactReversal],
      [{ id: PAYMENT_ID }],
    );

    await expect(
      settleFeePaymentInTransaction(
        replay.tx,
        dto(MobileMoneySettlementKind.FEE),
      ),
    ).resolves.toBe('quarantined');

    const statements = calls(replay.query);
    expect(statements[1].text).toContain('public.payment_allocations');
    expect(statements[1].text).toContain('invoice.amount_paid');
    expect(statements[2].text).toContain('UPDATE public.invoices');
    expect(statements[2].text).toContain(
      'DELETE FROM public.payment_allocations',
    );
    expect(statements[3].text).toContain('invoice_id = NULL');
    expect(statements[3].values).toContain(
      'settlement_constituents_inconsistent',
    );
    expect(statements[3].values).toContain('completed');
  });

  it.each([
    'wrong allocation amount',
    'wrong allocation invoice/student',
    'wrong allocation currency',
  ])('quarantines a completed replay with %s poison', async () => {
    relationGuard.mockRejectedValueOnce(
      new FinanceRelationIntegrityException('Provider fee settlement replay'),
    );
    const replay = fakeTx(
      [{ ...pendingFee, status: 'completed' }],
      [exactReversal],
      [{ id: PAYMENT_ID }],
    );

    await expect(
      settleFeePaymentInTransaction(
        replay.tx,
        dto(MobileMoneySettlementKind.FEE),
      ),
    ).resolves.toBe('quarantined');

    expect(replay.query).toHaveBeenCalledTimes(3);
    expect(calls(replay.query)[1].text).toContain('UPDATE public.invoices');
    expect(calls(replay.query)[1].text).toContain(
      'DELETE FROM public.payment_allocations',
    );
    expect(calls(replay.query)[2].values).toContain(
      'relation_integrity_failure',
    );
  });

  it('preserves relation-poisoned provider cash as an idempotent quarantine', async () => {
    relationGuard.mockRejectedValueOnce(
      new FinanceRelationIntegrityException('Provider fee settlement payment'),
    );
    const poisoned = fakeTx(
      [pendingFee],
      [emptyReversal],
      [{ id: PAYMENT_ID }],
    );
    await expect(
      settleFeePaymentInTransaction(
        poisoned.tx,
        dto(MobileMoneySettlementKind.FEE),
      ),
    ).resolves.toBe('quarantined');

    const quarantine = calls(poisoned.query)[2];
    expect(quarantine.text).toContain('invoice_id = NULL');
    expect(quarantine.values).toContain('relation_integrity_failure');
    expect(quarantine.text).toContain("'provider_confirmed', true");
    expect(quarantine.text).toContain("'quarantine_kind', 'captured_cash'");
    expect(quarantine.text).not.toContain(
      "COALESCE( payment.metadata->>'quarantined_at'",
    );
    expect(quarantine.text).toContain('ELSE to_jsonb($');
    expect(quarantine.values).toContain('125.00');
    expect(quarantine.values).toContain('KES');
    expectScoped(quarantine, PAYMENT_ID, INVOICE_ID);
    expect(receiptWriter).not.toHaveBeenCalled();

    const replay = fakeTx(
      [
        {
          ...pendingFee,
          invoice_id: null,
          status: 'completed',
          captured_cash_quarantine: true,
        },
      ],
      [emptyReversal],
      [{ id: PAYMENT_ID }],
    );
    await expect(
      settleFeePaymentInTransaction(
        replay.tx,
        dto(MobileMoneySettlementKind.FEE),
      ),
    ).resolves.toBe('quarantined');
    expect(replay.query).toHaveBeenCalledTimes(3);
    expect(calls(replay.query)[1].text).toContain('UPDATE public.invoices');
    expect(calls(replay.query)[2].text).toContain('invoice_id = NULL');
    expect(calls(replay.query)[2].text).toContain(
      "THEN payment.metadata->>'original_payment_amount'",
    );
  });

  it('clears stale retry-limit review metadata and keeps an exact replay settled', async () => {
    const pending = fakeTx(
      [
        {
          ...pendingFee,
          captured_cash_quarantine: false,
          review_reason: 'provider status unknown after 5 retries',
        },
      ],
      [
        {
          id: INVOICE_ID,
          status: 'pending',
          no_balance: false,
          exceeds_balance: false,
          ...invoiceHeadroomFacts,
          currency_mismatch: false,
        },
      ],
      [{ id: INVOICE_ID }],
      [{ id: 'allocation-id' }],
      [{ id: PAYMENT_ID }],
      [{ consistent: true }],
    );
    await expect(
      settleFeePaymentInTransaction(
        pending.tx,
        dto(MobileMoneySettlementKind.FEE),
      ),
    ).resolves.toBe('settled');
    const completed = calls(pending.query).at(-2)!;
    expect(completed.text).toContain("'needs_review', 'review_reason'");
    expect(completed.text).toContain("'cleanup_retries'");
    expect(completed.text).toContain("'provider_confirmed', true");

    const replay = fakeTx(
      [
        {
          ...pendingFee,
          status: 'completed',
          captured_cash_quarantine: false,
        },
      ],
      [{ consistent: true }],
    );
    await expect(
      settleFeePaymentInTransaction(
        replay.tx,
        dto(MobileMoneySettlementKind.FEE),
      ),
    ).resolves.toBe('settled');
    expect(replay.query).toHaveBeenCalledTimes(2);
  });

  it('rejects a pending capture with a preexisting credit constituent before invoice mutation', async () => {
    const poisoned = fakeTx(
      [pendingFee],
      [
        {
          id: INVOICE_ID,
          status: 'pending',
          no_balance: false,
          exceeds_balance: false,
          ...invoiceHeadroomFacts,
          currency_mismatch: false,
          preexisting_payment_effect: true,
        },
      ],
    );

    await expect(
      settleFeePaymentInTransaction(
        poisoned.tx,
        dto(MobileMoneySettlementKind.FEE),
      ),
    ).rejects.toThrow('Pending fee payment already has a credit constituent');

    expect(poisoned.query).toHaveBeenCalledTimes(2);
    expect(calls(poisoned.query)[1].text).toContain(
      'preexisting_payment_effect',
    );
    expect(calls(poisoned.query)).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          text: expect.stringContaining('UPDATE public.invoices'),
        }),
      ]),
    );
  });

  it.each([
    ['zero', '0.00'],
    ['negative', '-1.00'],
  ])(
    'quarantines a %s provider amount without crediting an invoice',
    async (_, amount) => {
      const invalid = fakeTx(
        [{ ...pendingFee, amount, invalid_amount: true }],
        [emptyReversal],
        [{ id: PAYMENT_ID }],
      );

      await expect(
        settleFeePaymentInTransaction(
          invalid.tx,
          dto(MobileMoneySettlementKind.FEE),
        ),
      ).resolves.toBe('quarantined');

      const statements = calls(invalid.query);
      expect(statements).toHaveLength(3);
      expect(statements[1].text).toContain('locked_allocations');
      expect(statements[2].text).toContain('invoice_id = NULL');
      expect(statements[2].values).toContain('invalid_provider_payment_amount');
    },
  );

  it('quarantines linked cash whose currency contradicts the invoice', async () => {
    const mismatch = fakeTx(
      [pendingFee],
      [
        {
          id: INVOICE_ID,
          status: 'pending',
          no_balance: false,
          exceeds_balance: false,
          ...invoiceHeadroomFacts,
          currency_mismatch: true,
        },
      ],
      [emptyReversal],
      [{ id: PAYMENT_ID }],
    );

    await expect(
      settleFeePaymentInTransaction(
        mismatch.tx,
        dto(MobileMoneySettlementKind.FEE),
      ),
    ).resolves.toBe('quarantined');

    const statements = calls(mismatch.query);
    expect(statements).toHaveLength(4);
    expect(statements[1].text).toContain('currency_mismatch');
    expect(statements[3].values).toContain(
      'provider_payment_currency_mismatch',
    );
    expect(statements[2].text).toContain('locked_allocations');
  });

  it('throws inside the transaction when allocation does not land', async () => {
    const fake = fakeTx(
      [pendingFee],
      [
        {
          id: INVOICE_ID,
          status: 'pending',
          no_balance: false,
          exceeds_balance: false,
          ...invoiceHeadroomFacts,
        },
      ],
      [{ id: INVOICE_ID }],
      [],
    );
    await expect(
      settleFeePaymentInTransaction(
        fake.tx,
        dto(MobileMoneySettlementKind.FEE),
      ),
    ).rejects.toThrow(ConflictException);
    expect(fake.query).toHaveBeenCalledTimes(4);
  });

  it('preserves terminal/over-balance cash as an unlinked review receipt', async () => {
    const fake = fakeTx(
      [pendingFee],
      [
        {
          id: INVOICE_ID,
          status: 'paid',
          no_balance: true,
          exceeds_balance: true,
        },
      ],
      [emptyReversal],
      [{ id: PAYMENT_ID }],
    );
    await expect(
      settleFeePaymentInTransaction(
        fake.tx,
        dto(MobileMoneySettlementKind.FEE),
      ),
    ).resolves.toBe('quarantined');
    const write = calls(fake.query)[3];
    expect(write.text).toContain('invoice_id = NULL');
    expect(write.text).toContain("COALESCE(payment.metadata, '{}'::jsonb)");
    expect(write.values).toContain('late_payment_for_terminal_invoice');
    expectScoped(write, PAYMENT_ID, INVOICE_ID);
  });

  // INV-MONEY-043: the aid-blind SQL balance says the 125.00 capture fits a
  // 1000.00 invoice, but 900.00 of committed aid leaves only 100.00: the capture
  // is kept as unlinked review cash, never credited (no COMMIT-time refusal).
  it('quarantines a capture that exceeds the headroom left after committed aid', async () => {
    const fake = fakeTx(
      [pendingFee],
      [
        {
          id: INVOICE_ID,
          status: 'pending',
          no_balance: false,
          exceeds_balance: false,
          ...invoiceHeadroomFacts,
        },
      ],
      [emptyReversal],
      [{ id: PAYMENT_ID }],
    );
    Object.assign(fake.tx, committedAidHeadroomTables('KES', 90000n));
    await expect(
      settleFeePaymentInTransaction(
        fake.tx,
        dto(MobileMoneySettlementKind.FEE),
      ),
    ).resolves.toBe('quarantined');
    const write = calls(fake.query)[3];
    expect(write.text).toContain('invoice_id = NULL');
    expect(write.values).toContain('late_payment_exceeds_invoice_balance');
    expect(
      calls(fake.query).some((q) =>
        q.text.includes('INSERT INTO public.payment_allocations'),
      ),
    ).toBe(false);
  });

  it('quarantines an unlinked captured fee receipt instead of status-only settlement', async () => {
    const fake = fakeTx(
      [{ ...pendingFee, invoice_id: null }],
      [emptyReversal],
      [{ id: PAYMENT_ID }],
    );
    await expect(
      settleFeePaymentInTransaction(
        fake.tx,
        dto(MobileMoneySettlementKind.FEE),
      ),
    ).resolves.toBe('quarantined');
    const write = calls(fake.query)[2];
    expect(write.text).toContain('invoice_id = NULL');
    expect(write.values).toContain('provider_payment_missing_invoice');
    expectScoped(write, PAYMENT_ID);
  });

  it('rolls back rather than unlinking when a credited allocation cannot be reversed exactly', async () => {
    const replay = fakeTx(
      [{ ...pendingFee, status: 'completed', invalid_amount: true }],
      [
        {
          ...exactReversal,
          valid_allocations: 0n,
          reversed_invoices: 0n,
          deleted_allocations: 0n,
        },
      ],
    );

    await expect(
      settleFeePaymentInTransaction(
        replay.tx,
        dto(MobileMoneySettlementKind.FEE),
      ),
    ).rejects.toThrow('Captured fee allocation reversal was not exact');
    expect(replay.query).toHaveBeenCalledTimes(2);
    expect(calls(replay.query)[1].text).toContain(
      'DELETE FROM public.payment_allocations',
    );
  });

  it('pays a subscription invoice and never references desired-only payment columns', async () => {
    const fake = fakeTx(
      [
        {
          id: PAYMENT_ID,
          invoice_id: INVOICE_ID,
          status: 'pending',
          amount: '100.00',
          currency: 'USD',
          payment_method: 'mtn_mobile_money',
          payment_reference: PROVIDER_REFERENCE,
        },
      ],
      [
        {
          id: INVOICE_ID,
          status: 'pending',
          total_amount: '100.00',
          currency: 'USD',
          line_items: null,
        },
      ],
      [{ exact: true }],
      [{ amount: '0.00' }],
      [{ id: INVOICE_ID }],
      [{ id: PAYMENT_ID }],
    );
    await expect(
      settleSubscriptionPaymentInTransaction(
        fake.tx,
        dto(MobileMoneySettlementKind.SUBSCRIPTION),
      ),
    ).resolves.toBe('settled');
    const statements = calls(fake.query);
    // The payment claim completes first: the invoice paid-coverage guard
    // derives 'paid' from COMPLETED payments only.
    expect(statements[4].text).toContain('UPDATE public.subscription_payments');
    expect(statements[4].text).not.toContain('updated_at');
    expect(statements[5].text).toContain('UPDATE public.subscription_invoices');
    for (const [index, statement] of statements.entries()) {
      index === 2 || index === 3
        ? expectScoped(statement, INVOICE_ID)
        : expectScoped(statement, PAYMENT_ID);
    }
    expectScoped(statements[4], INVOICE_ID);
  });

  it('acknowledges an exact completed subscription replay only after lifecycle proof', async () => {
    const replay = fakeTx(
      [
        {
          id: PAYMENT_ID,
          invoice_id: INVOICE_ID,
          status: 'completed',
          amount: '100.00',
          currency: 'USD',
          payment_method: 'mtn_mobile_money',
          payment_reference: PROVIDER_REFERENCE,
        },
      ],
      [{ consistent: true }],
    );

    await expect(
      settleSubscriptionPaymentInTransaction(
        replay.tx,
        dto(MobileMoneySettlementKind.SUBSCRIPTION),
      ),
    ).resolves.toBe('settled');
    expect(calls(replay.query)[1].text).toContain(
      'public.subscription_invoices',
    );
  });

  it('quarantines a completed subscription amount mismatch and recomputes its invoice', async () => {
    const request = dto(MobileMoneySettlementKind.SUBSCRIPTION);
    request.provider_amount = '90.00';
    const replay = fakeTx(
      [
        {
          id: PAYMENT_ID,
          invoice_id: INVOICE_ID,
          status: 'completed',
          amount: '100.00',
          currency: 'USD',
          payment_method: 'mtn_mobile_money',
          payment_reference: PROVIDER_REFERENCE,
        },
      ],
      [{ exact: true }],
      [{ id: PAYMENT_ID }],
      [{ id: INVOICE_ID }],
    );

    await expect(
      settleSubscriptionPaymentInTransaction(replay.tx, request),
    ).resolves.toBe('quarantined');
    const statements = calls(replay.query);
    expect(statements[1].text).toContain("status = 'refund_required'");
    expect(statements[1].values).toContain('90.00');
    expect(statements[2].text).toContain('UPDATE public.subscription_invoices');
    expect(statements[2].text).toContain("completed.status = 'completed'");
  });

  it('marks late subscription cash refund-required under the same lock', async () => {
    const fake = fakeTx(
      [
        {
          id: PAYMENT_ID,
          invoice_id: INVOICE_ID,
          status: 'pending',
          amount: '100.00',
          currency: 'USD',
          payment_method: 'mtn_mobile_money',
          payment_reference: PROVIDER_REFERENCE,
        },
      ],
      [
        {
          id: INVOICE_ID,
          status: 'paid',
          total_amount: '100.00',
          currency: 'USD',
        },
      ],
      [{ amount: '100.00' }],
      [{ id: PAYMENT_ID }],
    );
    await expect(
      settleSubscriptionPaymentInTransaction(
        fake.tx,
        dto(MobileMoneySettlementKind.SUBSCRIPTION),
      ),
    ).resolves.toBe('quarantined');
    const write = calls(fake.query)[3];
    expect(write.text).toContain("status = 'refund_required'");
    expectScoped(write, PAYMENT_ID, INVOICE_ID);
  });

  it('quarantines captured subscription cash when its linked invoice is missing', async () => {
    const fake = fakeTx(
      [
        {
          id: PAYMENT_ID,
          invoice_id: INVOICE_ID,
          status: 'pending',
          amount: '100.00',
          currency: 'USD',
          payment_method: 'mtn_mobile_money',
          payment_reference: PROVIDER_REFERENCE,
        },
      ],
      [],
      [{ id: PAYMENT_ID }],
      [],
    );
    await expect(
      settleSubscriptionPaymentInTransaction(
        fake.tx,
        dto(MobileMoneySettlementKind.SUBSCRIPTION),
      ),
    ).resolves.toBe('quarantined');
    expect(fake.query).toHaveBeenCalledTimes(4);
    expect(calls(fake.query)[2].text).toContain("status = 'refund_required'");
  });

  it('never settles a pending subscription capture without an invoice', async () => {
    const fake = fakeTx(
      [
        {
          id: PAYMENT_ID,
          invoice_id: null,
          status: 'pending',
          amount: '100.00',
          currency: 'USD',
          payment_method: 'mtn_mobile_money',
          payment_reference: PROVIDER_REFERENCE,
        },
      ],
      [{ id: PAYMENT_ID }],
    );

    await expect(
      settleSubscriptionPaymentInTransaction(
        fake.tx,
        dto(MobileMoneySettlementKind.SUBSCRIPTION),
      ),
    ).resolves.toBe('quarantined');
    expect(calls(fake.query)[1].text).toContain("status = 'refund_required'");
  });

  it('never acknowledges a completed subscription replay without an invoice', async () => {
    const fake = fakeTx(
      [
        {
          id: PAYMENT_ID,
          invoice_id: null,
          status: 'completed',
          amount: '100.00',
          currency: 'USD',
          payment_method: 'mtn_mobile_money',
          payment_reference: PROVIDER_REFERENCE,
        },
      ],
      [{ consistent: false }],
      [{ id: PAYMENT_ID }],
    );

    await expect(
      settleSubscriptionPaymentInTransaction(
        fake.tx,
        dto(MobileMoneySettlementKind.SUBSCRIPTION),
      ),
    ).resolves.toBe('quarantined');
    expect(calls(fake.query)[1].text).toContain(
      'payment.invoice_id IS NOT NULL',
    );
    expect(calls(fake.query)[2].text).toContain("status = 'refund_required'");
  });

  it('acknowledges refund-required replay only when provider money is exact', async () => {
    const exact = fakeTx(
      [
        {
          id: PAYMENT_ID,
          invoice_id: INVOICE_ID,
          status: 'refund_required',
          amount: '100.00',
          currency: 'USD',
          payment_method: 'mtn_mobile_money',
          payment_reference: PROVIDER_REFERENCE,
        },
      ],
      [{ exact: true }],
      [{ id: PAYMENT_ID }],
      [{ id: INVOICE_ID }],
    );
    await expect(
      settleSubscriptionPaymentInTransaction(
        exact.tx,
        dto(MobileMoneySettlementKind.SUBSCRIPTION),
      ),
    ).resolves.toBe('quarantined');
    expect(calls(exact.query)[2].text).toContain(
      'THEN payment.processed_at ELSE',
    );
    expect(calls(exact.query)[3].text).toContain(
      "completed.status = 'completed'",
    );

    const mismatch = fakeTx([
      {
        id: PAYMENT_ID,
        invoice_id: null,
        status: 'refund_required',
        amount: '99.00',
        currency: 'USD',
        payment_method: 'mtn_mobile_money',
        payment_reference: PROVIDER_REFERENCE,
      },
    ]);
    await expect(
      settleSubscriptionPaymentInTransaction(
        mismatch.tx,
        dto(MobileMoneySettlementKind.SUBSCRIPTION),
      ),
    ).rejects.toThrow(
      'Subscription quarantine contradicts provider amount or currency',
    );
    expect(mismatch.query).toHaveBeenCalledTimes(1);
  });

  it('fails closed when the provider reference no longer names the locked payment', async () => {
    const request = dto(MobileMoneySettlementKind.FEE);
    request.provider_reference = 'different-provider-reference';
    const fake = fakeTx([pendingFee]);

    await expect(
      settleFeePaymentInTransaction(fake.tx, request),
    ).rejects.toThrow(
      'Provider settlement reference does not match the locked payment',
    );
    expect(fake.query).toHaveBeenCalledTimes(1);
  });

  it('accepts the canonical M-Pesa method alias before leaving a terminal row unchanged', async () => {
    const request = dto(MobileMoneySettlementKind.FEE);
    request.provider = MobileMoneySettlementProvider.MPESA;
    const fake = fakeTx([
      { ...pendingFee, payment_method: 'mpesa', status: 'cancelled' },
    ]);

    await expect(settleFeePaymentInTransaction(fake.tx, request)).resolves.toBe(
      'unchanged',
    );
  });

  it('requires authenticated Stripe tenant-mode provenance before any settlement write', async () => {
    const request = dto(MobileMoneySettlementKind.FEE);
    request.provider = MobileMoneySettlementProvider.STRIPE;
    const fake = fakeTx([
      {
        ...pendingFee,
        payment_method: 'stripe',
        stripe_livemode: true,
      },
    ]);

    await expect(
      settleFeePaymentInTransaction(fake.tx, request),
    ).rejects.toThrow(
      'Stripe fee settlement provenance does not match the locked payment',
    );
    expect(fake.query).toHaveBeenCalledTimes(1);
  });

  it('quarantines provider cash when the stored amount cannot be decoded exactly', async () => {
    const fake = fakeTx(
      [{ ...pendingFee, amount: { malformed: true } }],
      [emptyReversal],
      [{ id: PAYMENT_ID }],
    );

    await expect(
      settleFeePaymentInTransaction(
        fake.tx,
        dto(MobileMoneySettlementKind.FEE),
      ),
    ).resolves.toBe('quarantined');
    expect(calls(fake.query)[2].values).toContain(
      'provider_payment_amount_mismatch',
    );
  });

  it('quarantines an amount-mismatched completed replay when relation integrity is poisoned', async () => {
    relationGuard.mockRejectedValueOnce(
      new FinanceRelationIntegrityException('Provider fee settlement replay'),
    );
    const request = dto(MobileMoneySettlementKind.FEE);
    request.provider_amount = '124.00';
    const fake = fakeTx(
      [{ ...pendingFee, status: 'completed' }],
      [exactReversal],
      [{ id: PAYMENT_ID }],
    );

    await expect(settleFeePaymentInTransaction(fake.tx, request)).resolves.toBe(
      'quarantined',
    );
    expect(calls(fake.query)[2].values).toContain('relation_integrity_failure');
  });

  it('propagates an unexpected relation failure on an amount-mismatched completed replay', async () => {
    relationGuard.mockRejectedValueOnce(new Error('relation store offline'));
    const request = dto(MobileMoneySettlementKind.FEE);
    request.provider_amount = '124.00';
    const fake = fakeTx([{ ...pendingFee, status: 'completed' }]);

    await expect(
      settleFeePaymentInTransaction(fake.tx, request),
    ).rejects.toThrow('relation store offline');
    expect(fake.query).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['completed replay', { ...pendingFee, status: 'completed' }],
    ['pending capture', pendingFee],
  ])('propagates unexpected relation failure for a %s', async (_, row) => {
    relationGuard.mockRejectedValueOnce(new Error('relation guard offline'));
    const fake = fakeTx([row]);

    await expect(
      settleFeePaymentInTransaction(
        fake.tx,
        dto(MobileMoneySettlementKind.FEE),
      ),
    ).rejects.toThrow('relation guard offline');
    expect(fake.query).toHaveBeenCalledTimes(1);
  });

  it('rejects a pending fee payment whose linked invoice vanished under lock', async () => {
    const fake = fakeTx([pendingFee], []);

    await expect(
      settleFeePaymentInTransaction(
        fake.tx,
        dto(MobileMoneySettlementKind.FEE),
      ),
    ).rejects.toThrow('Linked fee invoice was missing');
    expect(fake.query).toHaveBeenCalledTimes(2);
  });

  it('rolls back all fee writes when the final replay proof is inexact', async () => {
    const fake = fakeTx(
      [pendingFee],
      [
        {
          id: INVOICE_ID,
          status: 'pending',
          no_balance: false,
          exceeds_balance: false,
          ...invoiceHeadroomFacts,
          currency_mismatch: false,
          preexisting_payment_effect: false,
        },
      ],
      [{ id: INVOICE_ID }],
      [{ id: 'allocation-id' }],
      [{ id: PAYMENT_ID }],
      [{ consistent: false }],
    );

    await expect(
      settleFeePaymentInTransaction(
        fake.tx,
        dto(MobileMoneySettlementKind.FEE),
      ),
    ).rejects.toThrow('Fee payment settlement was not exact');
    expect(receiptWriter).toHaveBeenCalledTimes(1);
  });

  it('returns unchanged when no tenant-owned subscription payment is locked', async () => {
    const fake = fakeTx([]);

    await expect(
      settleSubscriptionPaymentInTransaction(
        fake.tx,
        dto(MobileMoneySettlementKind.SUBSCRIPTION),
      ),
    ).resolves.toBe('unchanged');
  });

  it('leaves a non-pending subscription provider state unchanged', async () => {
    const fake = fakeTx([
      {
        id: PAYMENT_ID,
        invoice_id: INVOICE_ID,
        status: 'cancelled',
        amount: '100.00',
        currency: 'USD',
        payment_method: 'mtn_mobile_money',
        payment_reference: PROVIDER_REFERENCE,
      },
    ]);

    await expect(
      settleSubscriptionPaymentInTransaction(
        fake.tx,
        dto(MobileMoneySettlementKind.SUBSCRIPTION),
      ),
    ).resolves.toBe('unchanged');
  });

  it('quarantines a pending subscription payment that contradicts provider money', async () => {
    const fake = fakeTx(
      [
        {
          id: PAYMENT_ID,
          invoice_id: null,
          status: 'pending',
          amount: '99.00',
          currency: 'USD',
          payment_method: 'mtn_mobile_money',
          payment_reference: PROVIDER_REFERENCE,
        },
      ],
      [{ id: PAYMENT_ID }],
    );

    await expect(
      settleSubscriptionPaymentInTransaction(
        fake.tx,
        dto(MobileMoneySettlementKind.SUBSCRIPTION),
      ),
    ).resolves.toBe('quarantined');
  });

  it('quarantines a pending subscription whose invoice currency is not exact', async () => {
    const fake = fakeTx(
      [
        {
          id: PAYMENT_ID,
          invoice_id: INVOICE_ID,
          status: 'pending',
          amount: '100.00',
          currency: 'USD',
          payment_method: 'mtn_mobile_money',
          payment_reference: PROVIDER_REFERENCE,
        },
      ],
      [
        {
          id: INVOICE_ID,
          status: 'pending',
          total_amount: '100.00',
          currency: 'KES',
          line_items: null,
        },
      ],
      [{ id: PAYMENT_ID }],
      [{ id: INVOICE_ID }],
    );

    await expect(
      settleSubscriptionPaymentInTransaction(
        fake.tx,
        dto(MobileMoneySettlementKind.SUBSCRIPTION),
      ),
    ).resolves.toBe('quarantined');
    expect(calls(fake.query)[2].text).toContain("status = 'refund_required'");
  });
});

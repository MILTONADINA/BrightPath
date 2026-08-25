import { ConflictException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  MobileMoneySettlementDto,
  MobileMoneySettlementKind,
} from './dto/mobile-money-settlement.dto';
import {
  settleFeePaymentInTransaction,
  settleSubscriptionPaymentInTransaction,
} from './mobile-money-settlement.queries';
import { persistCanonicalMobileMoneyReceipt } from './mobile-money-receipt.helper';

jest.mock('./mobile-money-receipt.helper', () => ({
  persistCanonicalMobileMoneyReceipt: jest.fn(),
}));

const PAYMENT_ID = '11111111-1111-4111-8111-111111111111';
const TENANT_ID = '22222222-2222-4222-8222-222222222222';
const INVOICE_ID = '33333333-3333-4333-8333-333333333333';
const receiptWriter = jest.mocked(persistCanonicalMobileMoneyReceipt);

const pendingFee = {
  id: PAYMENT_ID,
  invoice_id: INVOICE_ID,
  status: 'pending',
  tenant_id: TENANT_ID,
  student_id: '44444444-4444-4444-8444-444444444444',
  guardian_id: null,
  processed_by: '55555555-5555-4555-8555-555555555555',
  payment_method: 'airtel',
  amount: '125.00',
  currency: 'KES',
};

function dto(kind: MobileMoneySettlementKind): MobileMoneySettlementDto {
  return Object.assign(new MobileMoneySettlementDto(), {
    kind,
    payment_id: PAYMENT_ID,
    tenant_id: TENANT_ID,
    processed_at: '2026-08-24T20:00:00.000Z',
    metadata: { provider: 'airtel' },
  });
}

type RawQuery = { text: string; values: unknown[] };

function fakeTx(...results: unknown[][]) {
  const queue = [...results];
  const query = jest.fn(async (_sql: RawQuery) => queue.shift() ?? []);
  return {
    tx: { $queryRaw: query } as unknown as Prisma.TransactionClient,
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
  beforeEach(() => receiptWriter.mockReset().mockResolvedValue());

  it('returns unchanged when the exact tenant/payment row is absent or terminal', async () => {
    const missing = fakeTx([]);
    await expect(
      settleFeePaymentInTransaction(
        missing.tx,
        dto(MobileMoneySettlementKind.FEE),
      ),
    ).resolves.toBe('unchanged');
    expectScoped(calls(missing.query)[0], PAYMENT_ID);

    const terminal = fakeTx([
      { id: PAYMENT_ID, invoice_id: INVOICE_ID, status: 'completed' },
    ]);
    await expect(
      settleFeePaymentInTransaction(
        terminal.tx,
        dto(MobileMoneySettlementKind.FEE),
      ),
    ).resolves.toBe('unchanged');
    expect(terminal.query).toHaveBeenCalledTimes(1);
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
        },
      ],
      [{ id: INVOICE_ID }],
      [{ id: 'allocation-id' }],
      [{ id: PAYMENT_ID }],
    );

    await expect(
      settleFeePaymentInTransaction(
        fake.tx,
        dto(MobileMoneySettlementKind.FEE),
      ),
    ).resolves.toBe('settled');

    const statements = calls(fake.query);
    expect(statements).toHaveLength(5);
    for (const statement of statements) expectScoped(statement, PAYMENT_ID);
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
    expect(receiptWriter).toHaveBeenCalledWith(
      fake.tx,
      expect.anything(),
      pendingFee,
    );
  });

  it('merges callback metadata without erasing the locked payment metadata', async () => {
    const fake = fakeTx(
      [{ ...pendingFee, invoice_id: null }],
      [{ id: PAYMENT_ID }],
    );

    await settleFeePaymentInTransaction(
      fake.tx,
      dto(MobileMoneySettlementKind.FEE),
    );

    const write = calls(fake.query)[1];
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
        },
      ],
      [{ id: INVOICE_ID }],
      [{ id: 'allocation-id' }],
      [{ id: PAYMENT_ID }],
    );
    const replay = fakeTx([{ ...pendingFee, status: 'completed' }]);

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
    ).resolves.toBe('unchanged');
    expect(receiptWriter).toHaveBeenCalledTimes(1);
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
      [{ id: PAYMENT_ID, invoice_id: INVOICE_ID, status: 'pending' }],
      [
        {
          id: INVOICE_ID,
          status: 'paid',
          no_balance: true,
          exceeds_balance: true,
        },
      ],
      [{ id: PAYMENT_ID }],
    );
    await expect(
      settleFeePaymentInTransaction(
        fake.tx,
        dto(MobileMoneySettlementKind.FEE),
      ),
    ).resolves.toBe('settled');
    const write = calls(fake.query)[2];
    expect(write.text).toContain('invoice_id = NULL');
    expect(write.text).toContain("COALESCE(payment.metadata, '{}'::jsonb)");
    expect(write.values).toContain('late_payment_for_terminal_invoice');
    expectScoped(write, PAYMENT_ID, INVOICE_ID);
  });

  it('settles an unlinked fee receipt without inventing an invoice', async () => {
    const fake = fakeTx(
      [{ id: PAYMENT_ID, invoice_id: null, status: 'pending' }],
      [{ id: PAYMENT_ID }],
    );
    await expect(
      settleFeePaymentInTransaction(
        fake.tx,
        dto(MobileMoneySettlementKind.FEE),
      ),
    ).resolves.toBe('settled');
    const write = calls(fake.query)[1];
    expect(write.text).toContain('payment.invoice_id IS NULL');
    expectScoped(write, PAYMENT_ID);
  });

  it('pays a subscription invoice and never references desired-only payment columns', async () => {
    const fake = fakeTx(
      [{ id: PAYMENT_ID, invoice_id: INVOICE_ID, status: 'pending' }],
      [{ id: INVOICE_ID, status: 'open' }],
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
    expect(statements[2].text).toContain('UPDATE public.subscription_invoices');
    expect(statements[3].text).toContain('UPDATE public.subscription_payments');
    expect(statements[3].text).not.toContain('updated_at');
    for (const statement of statements) expectScoped(statement, PAYMENT_ID);
    expectScoped(statements[2], INVOICE_ID);
  });

  it('marks late subscription cash refund-required under the same lock', async () => {
    const fake = fakeTx(
      [{ id: PAYMENT_ID, invoice_id: INVOICE_ID, status: 'pending' }],
      [{ id: INVOICE_ID, status: 'paid' }],
      [{ id: PAYMENT_ID }],
    );
    await expect(
      settleSubscriptionPaymentInTransaction(
        fake.tx,
        dto(MobileMoneySettlementKind.SUBSCRIPTION),
      ),
    ).resolves.toBe('settled');
    const write = calls(fake.query)[2];
    expect(write.text).toContain("status = 'refund_required'");
    expectScoped(write, PAYMENT_ID, INVOICE_ID);
  });

  it('throws before a subscription payment flip when its linked invoice is missing', async () => {
    const fake = fakeTx(
      [{ id: PAYMENT_ID, invoice_id: INVOICE_ID, status: 'pending' }],
      [],
    );
    await expect(
      settleSubscriptionPaymentInTransaction(
        fake.tx,
        dto(MobileMoneySettlementKind.SUBSCRIPTION),
      ),
    ).rejects.toThrow('Linked subscription invoice was missing');
    expect(fake.query).toHaveBeenCalledTimes(2);
  });
});

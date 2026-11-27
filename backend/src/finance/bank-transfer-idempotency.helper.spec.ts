import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { createOrReplayBankTransfer } from './bank-transfer-idempotency.helper';

jest.mock('./finance-exact-relation-guard.helper', () => ({
  lockAndAssertInvoiceRelations: jest.fn().mockResolvedValue(undefined),
  lockAndAssertPaymentRelations: jest.fn().mockResolvedValue(undefined),
}));

type StoredPayment = {
  id: string;
  invoice_id: string | null;
  student_id: string;
  amount: Prisma.Decimal;
  currency: string | null;
  payment_method: string;
  notes: string | null;
  payment_reference: string | null;
  status: string;
  deleted_at: Date | null;
  metadata: Prisma.JsonValue | null;
  created_at: Date;
};

const args = (reference: string, amount = '500.00') => ({
  tenantId: 'tenant-1',
  invoiceId: 'invoice-1',
  studentId: 'student-1',
  organizationId: 'school-1',
  amount: new Prisma.Decimal(amount),
  currency: 'KES',
  reference,
  paymentDate: new Date('2026-08-24T00:00:00.000Z'),
  nowMs: 1_700_000_000_000,
  bankAccountId: 'bank-1',
});

function concurrentPrisma() {
  const rows: StoredPayment[] = [];
  const lockTails = new Map<string, Promise<void>>();
  let sequence = 0;
  const queryRawCalls: unknown[] = [];

  const acquire = async (key: string): Promise<() => void> => {
    const prior = lockTails.get(key) ?? Promise.resolve();
    let release!: () => void;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    lockTails.set(
      key,
      prior.then(() => held),
    );
    await prior;
    return release;
  };

  const prisma = {
    $transaction: jest.fn(async (callback: (tx: unknown) => unknown) => {
      let release: (() => void) | undefined;
      const tx = {
        // INV-CONC-037: the void lock must not be read through $queryRaw.
        $queryRaw: jest.fn(async (query: unknown) => {
          queryRawCalls.push(query);
          return [];
        }),
        $executeRaw: jest.fn(async (query: { values: unknown[] }) => {
          release = await acquire(String(query.values[0]));
          return 1;
        }),
        payments: {
          findMany: jest.fn(
            async ({ where }: { where: Record<string, unknown> }) => {
              // Yield so a lock-neutered implementation lets both writers read
              // the same empty state before either creates.
              await Promise.resolve();
              return rows
                .filter(
                  (row) =>
                    row.payment_reference === where.payment_reference &&
                    where.tenant_id === 'tenant-1',
                )
                .slice(0, 2);
            },
          ),
          create: jest.fn(
            async ({ data }: { data: Record<string, unknown> }) => {
              await Promise.resolve();
              const row: StoredPayment = {
                id: `payment-${++sequence}`,
                invoice_id: data.invoice_id as string,
                student_id: data.student_id as string,
                amount: new Prisma.Decimal(data.amount as Prisma.Decimal.Value),
                currency: data.currency as string,
                payment_method: data.payment_method as string,
                notes: (data.notes ?? null) as string | null,
                payment_reference: data.payment_reference as string,
                status: data.status as string,
                deleted_at: null,
                metadata: (data.metadata ?? null) as Prisma.JsonValue | null,
                created_at: new Date(),
              };
              rows.push(row);
              return { id: row.id, status: row.status };
            },
          ),
        },
      };
      try {
        return await callback(tx);
      } finally {
        release?.();
      }
    }),
  };
  return {
    prisma: prisma as unknown as PrismaService,
    rows,
    queryRawCalls,
  };
}

describe('createOrReplayBankTransfer applied-schema serialization', () => {
  it('returns one winning row to two concurrent identical submissions', async () => {
    const { prisma, rows, queryRawCalls } = concurrentPrisma();

    const [first, replay] = await Promise.all([
      createOrReplayBankTransfer(prisma, args('BANK-REF-1')),
      createOrReplayBankTransfer(prisma, args('BANK-REF-1')),
    ]);

    expect(first).toEqual(replay);
    expect(rows).toHaveLength(1);
    expect(queryRawCalls).toHaveLength(0);
  });

  it('rejects reuse of a reference with a conflicting money identity', async () => {
    const { prisma, rows } = concurrentPrisma();
    await createOrReplayBankTransfer(prisma, args('BANK-REF-2'));

    await expect(
      createOrReplayBankTransfer(prisma, args('BANK-REF-2', '600.00')),
    ).rejects.toMatchObject({ code: 'PAYMENT.DUPLICATE' });
    expect(rows).toHaveLength(1);
  });

  it('rejects reuse of a reference with conflicting client payload', async () => {
    const { prisma, rows } = concurrentPrisma();
    await createOrReplayBankTransfer(prisma, {
      ...args('BANK-REF-3'),
      notes: 'first declaration',
    });

    await expect(
      createOrReplayBankTransfer(prisma, {
        ...args('BANK-REF-3'),
        notes: 'different declaration',
      }),
    ).rejects.toMatchObject({ code: 'PAYMENT.DUPLICATE' });
    expect(rows).toHaveLength(1);
  });

  it('preserves two distinct real transfer references', async () => {
    const { prisma, rows } = concurrentPrisma();

    const created = await Promise.all([
      createOrReplayBankTransfer(prisma, args('BANK-REF-A')),
      createOrReplayBankTransfer(prisma, args('BANK-REF-B')),
    ]);

    expect(created[0].id).not.toBe(created[1].id);
    expect(rows.map((row) => row.payment_reference).sort()).toEqual([
      'BANK-REF-A',
      'BANK-REF-B',
    ]);
  });
});

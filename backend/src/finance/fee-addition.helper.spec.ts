import {
  approveFeeAddition,
  recordFeeAddition,
  withdrawFeeAddition,
} from './fee-addition.helper';

/** features/feature-19 FR-019.j: approval and withdrawal against issuing. */
const actor = { tenantId: 't', schools: ['o'], actorId: 'second' };

function store(over: { issued?: boolean; versions?: number } = {}) {
  const events: string[] = [];
  const read = <T>(name: string, value: T) =>
    jest.fn().mockImplementation(() => {
      events.push(name);
      return Promise.resolve(value);
    });
  const tx = {
    $executeRaw: read('catalogue-lock', 1),
    $queryRaw: read('finance-lock', []),
    finance_fee_additions: {
      findFirst: read('read', {
        id: 'r',
        organization_id: 'o',
        academic_year_id: 'y',
        new_fee_key: 'n',
        old_fee_key: 'b',
        drafted_by: 'first',
        approved_at: new Date(),
        withdrawn_at: null,
      }),
      updateMany: read('write', { count: 1 }),
    },
    finance_fee_items: {
      findMany: read(
        'read',
        Array.from({ length: over.versions ?? 0 }, (_, at) => ({
          id: `v${at}`,
        })),
      ),
    },
    invoice_items: {
      findFirst: read('read', over.issued ? { id: 'line' } : null),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  const $transaction = jest.fn((work: (client: typeof tx) => unknown) =>
    work(tx),
  );
  return { prisma: { $transaction } as never, $transaction, events, tx };
}

describe('FR-019.j BP-INVOICE-ISSUE-001 approval and withdrawal against issuing', () => {
  it.each([approveFeeAddition, withdrawFeeAddition])(
    'takes the finance lock before the first read, each read seeing what was committed by then',
    async (act) => {
      const { prisma, $transaction, events } = store();
      await act(prisma, actor, 'r');
      expect(events.slice(0, 3)).toEqual([
        'catalogue-lock',
        'finance-lock',
        'read',
      ]);
      // No serializable snapshot, which would be older than the lock.
      expect($transaction.mock.calls[0]).toHaveLength(1);
    },
  );

  it('refuses the withdrawal once a bill was issued, whatever its time', async () => {
    const { prisma, tx } = store({ issued: true });
    await expect(withdrawFeeAddition(prisma, actor, 'r')).rejects.toMatchObject(
      { status: 409 },
    );
    expect(tx.finance_fee_additions.updateMany).not.toHaveBeenCalled();
    expect(
      JSON.stringify(tx.invoice_items.findFirst.mock.calls[0]),
    ).not.toContain('created_at');
  });

  it('refuses rather than cutting the list of item versions', async () => {
    const { prisma, tx } = store({ versions: 101 });
    await expect(withdrawFeeAddition(prisma, actor, 'r')).rejects.toMatchObject(
      { status: 409 },
    );
    expect(tx.finance_fee_additions.updateMany).not.toHaveBeenCalled();
  });
});

describe('FR-019.j BP-INVOICE-ISSUE-001 two records of one pair at once', () => {
  it('answers the one the database refuses with 409, not 500', async () => {
    const prisma = {
      $transaction: jest.fn().mockRejectedValue({ code: 'P2002' }),
    } as never;
    await expect(
      recordFeeAddition(prisma, actor, { organization_id: 'o' } as never),
    ).rejects.toMatchObject({ status: 409 });
  });
});

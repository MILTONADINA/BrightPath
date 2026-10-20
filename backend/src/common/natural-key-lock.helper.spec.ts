import { withNaturalKeyLock } from './natural-key-lock.helper';

describe('withNaturalKeyLock (INV-CONC-001)', () => {
  it('locks the tenant-bound natural key before running the decision', async () => {
    const order: string[] = [];
    const tx = {
      $queryRaw: jest.fn(),
      $executeRaw: jest.fn(async () => order.push('lock')),
    };
    const prisma = {
      $transaction: jest.fn(async (work: (client: typeof tx) => unknown) =>
        work(tx),
      ),
    };

    const result = await withNaturalKeyLock(
      prisma as never,
      'fee-structure',
      ['tenant-a', 'year-a', null, 'Tuition', 'tuition'],
      async (client) => {
        expect(client).toBe(tx);
        order.push('decision');
        return 'created';
      },
    );

    expect(result).toBe('created');
    expect(order).toEqual(['lock', 'decision']);
    // INV-CONC-037: pg_advisory_xact_lock returns void, so it is an effect-only
    // statement and must go through $executeRaw.
    expect(tx.$queryRaw).not.toHaveBeenCalled();
    const sql = tx.$executeRaw.mock.calls[0][0] as {
      strings: readonly string[];
      values: unknown[];
    };
    expect(sql.strings.join('')).toContain('pg_advisory_xact_lock');
    expect(sql.values[0]).toContain(
      'fee-structure:["tenant-a","year-a",null,"Tuition","tuition"]',
    );
  });

  it('makes two racing check-then-creates produce one row', async () => {
    const rows: string[] = [];
    const queues = new Map<string, Promise<void>>();
    const prisma = {
      $transaction: jest.fn(async (work: (tx: unknown) => unknown) => {
        let release: (() => void) | undefined;
        const tx = {
          $executeRaw: jest.fn(async (sql: { values: unknown[] }) => {
            const key = String(sql.values[0]);
            const previous = queues.get(key) ?? Promise.resolve();
            let unlock!: () => void;
            const held = new Promise<void>((resolve) => (unlock = resolve));
            queues.set(
              key,
              previous.then(() => held),
            );
            await previous;
            release = unlock;
          }),
        };
        try {
          return await work(tx);
        } finally {
          release?.();
        }
      }),
    };
    const createOnce = () =>
      withNaturalKeyLock(
        prisma as never,
        'logical-create',
        ['tenant-a', 'same-key'],
        async () => {
          const existing = rows[0];
          await Promise.resolve(); // expose the pre-fix read/create interleave
          if (existing) return existing;
          rows.push('row-1');
          return 'row-1';
        },
      );

    await expect(Promise.all([createOnce(), createOnce()])).resolves.toEqual([
      'row-1',
      'row-1',
    ]);
    expect(rows).toEqual(['row-1']);
  });
});

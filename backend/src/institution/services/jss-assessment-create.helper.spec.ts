import { createAssessmentSerialized } from './jss-assessment-create.helper';

/**
 * Behavioural fake for the slice of Prisma this helper touches.
 *
 * `$transaction` hands the callback a client whose `$executeRaw` behaves like
 * `pg_advisory_xact_lock`: it BLOCKS while another transaction holds the lock
 * and is released when that transaction exits. `findFirst` snapshots the table
 * before its simulated round-trip, so two callers that both read before either
 * writes see the same (empty) state — which is exactly the interleaving the
 * lock has to prevent.
 */
function makeFakePrisma(
  opts: { timezone?: string; onFindFirst?: () => void } = {},
) {
  const rows: Array<Record<string, any>> = [];
  const calls = { tenants: 0, lock: 0, queryRaw: 0, findFirst: 0, create: 0 };
  let locked = false;
  const waiters: Array<() => void> = [];

  const assessments = {
    findFirst: async ({ where }: any) => {
      calls.findFirst++;
      opts.onFindFirst?.();
      const match = rows.find(
        (r) =>
          r.tenant_id === where.tenant_id &&
          r.subject === where.subject &&
          r.assessment_name === where.assessment_name &&
          Number(r.assessment_date) === Number(where.assessment_date),
      );
      await Promise.resolve();
      return match ?? null;
    },
    create: async ({ data }: any) => {
      calls.create++;
      const row = { id: `assess-${rows.length + 1}`, ...data };
      rows.push(row);
      await Promise.resolve();
      return row;
    },
  };

  const prisma: any = {
    tenants: {
      findUnique: async () => {
        calls.tenants++;
        await Promise.resolve();
        return { timezone: opts.timezone ?? 'Africa/Nairobi' };
      },
    },
    jss_practical_assessments: assessments,
    // INV-CONC-037: the void lock must never be issued through $queryRaw.
    $queryRaw: async () => {
      calls.queryRaw++;
      return [];
    },
    $transaction: async (cb: (tx: any) => Promise<unknown>) => {
      let held = false;
      const tx = {
        ...prisma,
        $executeRaw: async () => {
          calls.lock++;
          while (locked) {
            await new Promise<void>((resolve) => waiters.push(resolve));
          }
          locked = true;
          held = true;
          return 1;
        },
      };
      try {
        return await cb(tx);
      } finally {
        if (held) {
          locked = false;
          waiters.shift()?.();
        }
      }
    },
  };

  return { prisma, rows, calls };
}

const dto = (extra: Record<string, unknown> = {}) =>
  ({
    name: 'Titration Lab',
    subject: 'Chemistry',
    ...extra,
  }) as any;

describe('createAssessmentSerialized', () => {
  afterEach(() => jest.useRealTimers());

  describe('INV-CONC-001 — the database serializes the natural key', () => {
    it('creates ONE assessment when two concurrent submits race', async () => {
      const { prisma, rows, calls } = makeFakePrisma();

      const [first, second] = await Promise.all([
        createAssessmentSerialized(prisma, 't1', 'u1', dto({ due_date: '2026-06-15' })), // prettier-ignore
        createAssessmentSerialized(prisma, 't1', 'u1', dto({ due_date: '2026-06-15' })), // prettier-ignore
      ]);

      expect(calls.create).toBe(1);
      expect(rows).toHaveLength(1);
      // The loser observes the winner's committed row instead of opening a
      // second assessment shell that would split the class's entered scores.
      expect((first as any).id).toBe((second as any).id);
    });

    it('takes the advisory lock BEFORE the dedup read, inside the transaction', async () => {
      const order: string[] = [];
      const { prisma, calls } = makeFakePrisma({
        onFindFirst: () => order.push('read'),
      });
      const originalTransaction = prisma.$transaction;
      prisma.$transaction = async (cb: any) => {
        order.push('begin');
        return originalTransaction(async (tx: any) => {
          const wrapped = {
            ...tx,
            $executeRaw: async (...args: any[]) => {
              order.push('lock');
              return tx.$executeRaw(...args);
            },
          };
          return cb(wrapped);
        });
      };

      await createAssessmentSerialized(prisma, 't1', 'u1', dto({ due_date: '2026-06-15' })); // prettier-ignore

      expect(order).toEqual(['begin', 'lock', 'read']);
      expect(calls.lock).toBe(1);
      expect(calls.queryRaw).toBe(0);
    });
  });

  describe('INV-TIME-003 — the calendar day is resolved once and carried', () => {
    it('files the row on the SAME day the dedup check was made against, across tenant midnight', async () => {
      // 2026-08-22T20:59:59.5Z is 23:59:59.5 in Africa/Nairobi (UTC+3).
      jest.useFakeTimers({ now: new Date('2026-08-22T20:59:59.500Z') });

      const { prisma, calls } = makeFakePrisma({
        // The dedup read spans local midnight: the tenant day is now 08-23.
        onFindFirst: () =>
          jest.setSystemTime(new Date('2026-08-22T21:00:00.500Z')),
      });
      const findFirst = jest.spyOn(prisma.jss_practical_assessments, 'findFirst'); // prettier-ignore
      const create = jest.spyOn(prisma.jss_practical_assessments, 'create');

      await createAssessmentSerialized(prisma, 't1', 'u1', dto());

      const dedupDay = findFirst.mock.calls[0][0].where.assessment_date;
      const storedDay = create.mock.calls[0][0].data.assessment_date;
      expect(storedDay).toEqual(dedupDay);
      expect(storedDay).toEqual(new Date('2026-08-22'));
      // One resolution, not one per end (each call re-reads tenants.timezone).
      expect(calls.tenants).toBe(1);
    });

    it('honours an explicit due_date on both ends without reading the clock', async () => {
      const { prisma, calls } = makeFakePrisma();
      const create = jest.spyOn(prisma.jss_practical_assessments, 'create');

      await createAssessmentSerialized(prisma, 't1', 'u1', dto({ due_date: '2026-06-15' })); // prettier-ignore

      expect(create.mock.calls[0][0].data.assessment_date).toEqual(
        new Date('2026-06-15'),
      );
      expect(calls.tenants).toBe(0);
    });
  });

  it('preserves the mapped fields and the max_score default', async () => {
    const { prisma } = makeFakePrisma();
    const create = jest.spyOn(prisma.jss_practical_assessments, 'create');

    await createAssessmentSerialized(
      prisma,
      't1',
      'u1',
      dto({ due_date: '2026-06-15', description: 'Acid-base', skills_assessed: ['pipetting'] }), // prettier-ignore
    );

    expect(create.mock.calls[0][0].data).toEqual(
      expect.objectContaining({
        tenant_id: 't1',
        assessment_name: 'Titration Lab',
        subject: 'Chemistry',
        description: 'Acid-base',
        max_score: 100,
        skills_assessed: ['pipetting'],
        created_by: 'u1',
      }),
    );
  });
});

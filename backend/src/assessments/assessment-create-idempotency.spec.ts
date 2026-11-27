import { dedupeOrCreateAssessment } from './assessment-tenant-guard';
import { updateAssessmentWithGradeFloor } from './assessment-grade-floor-update.helper';

describe('dedupeOrCreateAssessment atomicity', () => {
  function database() {
    const rows: Array<Record<string, unknown>> = [];
    const lockTails = new Map<string, Promise<void>>();
    const executeRaw = jest.fn();
    const assessments = {
      findFirst: jest.fn(
        async ({ where }: { where: Record<string, unknown> }) => {
          const found = rows.find((row) =>
            typeof where.id === 'string'
              ? row.id === where.id && row.tenant_id === where.tenant_id
              : typeof where.id === 'object' && where.id?.not === row.id
                ? false
                : Object.keys(where).length === 1
                  ? row.tenant_id === where.tenant_id
                  : row.tenant_id === where.tenant_id &&
                    row.name === where.name &&
                    row.subject_id === where.subject_id &&
                    row.class_section_id === where.class_section_id &&
                    row.term_id === where.term_id,
          );
          await Promise.resolve();
          return found ? { ...found } : null;
        },
      ),
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const row = { id: `assessment-${rows.length + 1}`, ...data };
        rows.push(row);
        return { ...row };
      }),
      updateManyAndReturn: jest.fn(
        async ({
          where,
          data,
        }: {
          where: any;
          data: Record<string, unknown>;
        }) => {
          const row = rows.find(
            (candidate) =>
              candidate.id === where.id &&
              candidate.tenant_id === where.tenant_id,
          );
          if (!row) return [];
          Object.assign(row, data);
          return [{ ...row }];
        },
      ),
    };
    const prisma = {
      $transaction: jest.fn(async (callback: (client: any) => unknown) => {
        const releases: Array<() => void> = [];
        const tx = {
          assessments,
          grades: { count: jest.fn().mockResolvedValue(0) },
          $queryRaw: jest
            .fn()
            .mockImplementation(async () =>
              rows.length > 0 ? [{ ...rows[0] }] : [],
            ),
          $executeRaw: async (query: { values?: unknown[] }) => {
            executeRaw(query);
            const key = String(query.values?.[0] ?? 'default');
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
            releases.push(release);
            return 1;
          },
        };
        try {
          return await callback(tx);
        } finally {
          releases.reverse().forEach((release) => release());
        }
      }),
    };
    return { prisma, executeRaw, assessments, rows };
  }

  it('serializes two concurrent creates for one natural key', async () => {
    const db = database();
    const create = () =>
      dedupeOrCreateAssessment(
        db.prisma as never,
        'tenant-atomic',
        'class-atomic',
        {
          name: 'Tagged Concurrent Exam',
          subject_id: 'subject-atomic',
          term_id: 'term-atomic',
        },
      );

    const results = await Promise.all([create(), create()]);

    expect(db.rows).toHaveLength(1);
    expect(db.assessments.create).toHaveBeenCalledTimes(1);
    expect(results).toHaveLength(2);
    expect(results.map((row) => row?.id)).toEqual([
      'assessment-1',
      'assessment-1',
    ]);
    expect(db.executeRaw).toHaveBeenCalledTimes(2);
  });

  it('preserves distinct legitimate assessment keys', async () => {
    const db = database();
    const first = await dedupeOrCreateAssessment(
      db.prisma as never,
      'tenant-atomic',
      'class-atomic',
      { name: 'Tagged Quiz A', subject_id: 'subject-atomic' },
    );
    const second = await dedupeOrCreateAssessment(
      db.prisma as never,
      'tenant-atomic',
      'class-atomic',
      { name: 'Tagged Quiz B', subject_id: 'subject-atomic' },
    );

    expect(db.rows).toHaveLength(2);
    expect(first?.id).toBe('assessment-1');
    expect(second?.id).toBe('assessment-2');
  });

  it('uses the exact same natural-key lock for create and update', async () => {
    const db = database();
    await dedupeOrCreateAssessment(
      db.prisma as never,
      'tenant-atomic',
      'class-atomic',
      {
        name: 'Shared Key',
        subject_id: 'subject-atomic',
        term_id: 'term-atomic',
      },
    );

    await updateAssessmentWithGradeFloor(
      db.prisma as never,
      'assessment-1',
      'tenant-atomic',
      100,
      undefined,
      { name: 'Shared Key' },
      {
        class_section_id: 'class-atomic',
        subject_id: 'subject-atomic',
      },
      { name: 'Shared Key' },
    );

    const lockKeys = db.executeRaw.mock.calls.map(
      ([query]) => (query as { values: unknown[] }).values[0],
    );
    expect(lockKeys).toEqual([lockKeys[0], lockKeys[0]]);
  });
});

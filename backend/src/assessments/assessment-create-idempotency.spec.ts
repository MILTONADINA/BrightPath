import { dedupeOrCreateAssessment } from './assessment-tenant-guard';

describe('dedupeOrCreateAssessment atomicity', () => {
  function database() {
    const rows: Array<Record<string, unknown>> = [];
    let sequence = Promise.resolve();
    const assessments = {
      findFirst: jest.fn(
        async ({ where }: { where: Record<string, unknown> }) => {
          const found = rows.find((row) =>
            where.id
              ? row.id === where.id && row.tenant_id === where.tenant_id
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
    };
    const tx = {
      assessments,
      $executeRaw: jest.fn().mockResolvedValue(1),
    };
    const prisma = {
      $transaction: jest.fn((callback: (client: typeof tx) => unknown) => {
        const run = sequence.then(() => callback(tx));
        sequence = run.then(
          () => undefined,
          () => undefined,
        );
        return run;
      }),
    };
    return { prisma, tx, assessments, rows };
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
    expect(db.tx.$executeRaw).toHaveBeenCalledTimes(2);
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
});

import { applyAssessmentSoftDelete } from './assessment-soft-delete.proxy';

describe('assessment soft-delete proxy (pending assessments.deleted_at column)', () => {
  // Pending column coverage: assessments.deleted_at @ 20261018020000_assessment_soft_delete.sql
  it('filters deleted rows while preserving tenant and school predicates for every list/count read', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const count = jest.fn().mockResolvedValue(0);
    const scoped = applyAssessmentSoftDelete({
      assessments: { findMany, count },
    });
    const where = {
      tenant_id: 'tenant-a',
      classes: { is: { organization_id: 'school-a' } },
    };

    await scoped.assessments.findMany({ where });
    await scoped.assessments.count({ where });

    expect(findMany).toHaveBeenCalledWith({
      where: { ...where, deleted_at: null },
    });
    expect(count).toHaveBeenCalledWith({
      where: { ...where, deleted_at: null },
    });
  });

  it.each([
    'aggregate',
    'count',
    'findFirst',
    'findFirstOrThrow',
    'findMany',
    'findUnique',
    'findUniqueOrThrow',
    'groupBy',
  ])(
    'filters the %s read without weakening its existing scope',
    async (operation) => {
      const read = jest.fn().mockResolvedValue([]);
      const scoped = applyAssessmentSoftDelete({
        assessments: { [operation]: read },
      });
      const where = { tenant_id: 'tenant-a', id: 'assessment-a' };

      await scoped.assessments[operation]({ where });

      expect(read).toHaveBeenCalledWith({
        where: { ...where, deleted_at: null },
      });
    },
  );

  it('filters assessment reads inside interactive transactions', async () => {
    const findFirst = jest.fn().mockResolvedValue(null);
    const tx = { assessments: { findFirst } };
    const scoped = applyAssessmentSoftDelete({
      assessments: { findFirst: jest.fn() },
      $transaction: (run: (client: typeof tx) => Promise<unknown>) => run(tx),
    });

    await scoped.$transaction((client) =>
      client.assessments.findFirst({
        where: { tenant_id: 'tenant-a', id: 'assessment-a' },
      }),
    );

    expect(findFirst).toHaveBeenCalledWith({
      where: { tenant_id: 'tenant-a', id: 'assessment-a', deleted_at: null },
    });
  });

  it('excludes tombstones from a bare findMany call', async () => {
    const rows = [
      { id: 'live', deleted_at: null },
      { id: 'deleted', deleted_at: new Date('2026-10-16T00:00:00Z') },
    ];
    const findMany = jest.fn(({ where = {} } = {}) =>
      Promise.resolve(
        rows.filter((row) => row.deleted_at === where.deleted_at),
      ),
    );
    const scoped = applyAssessmentSoftDelete({ assessments: { findMany } });

    await expect(scoped.assessments.findMany()).resolves.toEqual([rows[0]]);
    expect(findMany).toHaveBeenCalledWith({ where: { deleted_at: null } });
  });

  it('turns delegate deletes into tenant-scoped live-row tombstones', async () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 1 });
    const scoped = applyAssessmentSoftDelete({
      assessments: { deleteMany: jest.fn(), updateMany },
    });

    await scoped.assessments.deleteMany({ where: { tenant_id: 'tenant-a' } });

    expect(updateMany).toHaveBeenCalledWith({
      where: { tenant_id: 'tenant-a', deleted_at: null },
      data: { deleted_at: expect.any(Date) },
    });
  });

  it('fails closed with the named migration when a query sees the old schema', async () => {
    const findMany = jest.fn().mockRejectedValue({ code: 'P2022' });
    const scoped = applyAssessmentSoftDelete({ assessments: { findMany } });

    await expect(
      scoped.assessments.findMany({ where: { tenant_id: 'tenant-a' } }),
    ).rejects.toMatchObject({
      status: 503,
      migration: '20261018020000_assessment_soft_delete.sql',
    });
  });

  it('refuses upsert loudly so a tombstoned id never reaches the create path', async () => {
    const upsert = jest.fn();
    const scoped = applyAssessmentSoftDelete({ assessments: { upsert } });

    await expect(
      scoped.assessments.upsert({
        where: { id: 'tombstoned' },
        create: { id: 'tombstoned' },
        update: {},
      }),
    ).rejects.toThrow(/assessments\.upsert is not supported/);
    expect(upsert).not.toHaveBeenCalled();
  });

  it('refuses a client with no assessments delegate instead of silently skipping the filter', () => {
    expect(() => applyAssessmentSoftDelete({ other: {} })).toThrow(
      'Prisma assessments delegate is unavailable',
    );
  });

  it('passes through non-function delegate members untouched', () => {
    const scoped = applyAssessmentSoftDelete({
      assessments: { findMany: jest.fn(), name: 'assessments' },
    });

    expect(scoped.assessments.name).toBe('assessments');
  });

  it('fails loudly when a delete cannot be rewritten to its tombstone update', async () => {
    const scoped = applyAssessmentSoftDelete({
      assessments: { delete: jest.fn() },
    });

    await expect(
      scoped.assessments.delete({ where: { id: 'a1' } }),
    ).rejects.toThrow('Prisma assessments.update is unavailable');
  });

  it('passes a non-function $transaction and other client members through', () => {
    const queryRaw = jest.fn();
    const scoped = applyAssessmentSoftDelete({
      assessments: { findMany: jest.fn() },
      $transaction: 'not-callable',
      $queryRaw: queryRaw,
    });

    expect(scoped.$transaction).toBe('not-callable');
    expect(scoped.$queryRaw).toBe(queryRaw);
  });
});

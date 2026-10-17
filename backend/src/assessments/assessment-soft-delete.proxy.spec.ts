import { applyAssessmentSoftDelete } from './assessment-soft-delete.proxy';

describe('assessment soft-delete proxy [PENDING MIGRATION — NOT DEPLOYED: assessments]', () => {
  // PENDING-MIGRATION-COVERAGE: assessments @ 20261016090000_assessment_soft_delete.sql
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

  it('excludes tombstones from a bare findMany call', async () => {
    const rows = [
      { id: 'live', deleted_at: null },
      { id: 'deleted', deleted_at: new Date('2026-10-16T00:00:00Z') },
    ];
    const findMany = jest.fn(({ where = {} } = {}) =>
      Promise.resolve(rows.filter((row) => row.deleted_at === where.deleted_at)),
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
      migration: '20261016090000_assessment_soft_delete.sql',
    });
  });
});

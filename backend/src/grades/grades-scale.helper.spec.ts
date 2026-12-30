import {
  learnerOrganizationId,
  loadGradeRanges,
  loadGradeRangesByOrganization,
} from './grades-scale.helper';
import { prismaStub } from './prisma-stub.spec-helper';

/**
 * ADR-006 (one school per leaf) and CTO-GRADE-SCALE-SCOPE-001: the grade scale
 * of a record is read for the record's school only. A sibling school's system
 * is never eligible, and an ambiguous set is "not configured", never a pick.
 */
const TENANT = 'tenant-1';
const RANGES_A = [{ letter: 'A', minScore: 80 }];
const RANGES_B = [{ letter: 'B', minScore: 60 }];

/** A grading_systems stub whose findMany answers each call from `batches`. */
async function scaleStub(batches: unknown[][]) {
  const findMany = jest.fn();
  for (const batch of batches) findMany.mockResolvedValueOnce(batch);
  const prisma = await prismaStub({ grading_systems: { findMany } });
  return { prisma, findMany };
}

describe('loadGradeRanges — school scope (ADR-006, CTO-GRADE-SCALE-SCOPE-001)', () => {
  it('ADR-006 / CTO-GRADE-SCALE-SCOPE-001: a school read is tenant-scoped and eligible only for tenant-wide or that school system', async () => {
    const { prisma, findMany } = await scaleStub([[], []]);

    await expect(loadGradeRanges(prisma, TENANT, 'org-a')).resolves.toBeNull();

    expect(findMany).toHaveBeenCalledTimes(2);
    for (const [args] of findMany.mock.calls) {
      expect(args.where.tenant_id).toBe(TENANT);
      expect(args.where.OR).toEqual([
        { organization_id: null },
        { organization_id: 'org-a' },
      ]);
    }
  });

  it('ADR-006 / CTO-GRADE-SCALE-SCOPE-001: a null school reads tenant-wide systems only', async () => {
    const { prisma, findMany } = await scaleStub([[], []]);

    await expect(loadGradeRanges(prisma, TENANT, null)).resolves.toBeNull();

    for (const [args] of findMany.mock.calls) {
      expect(args.where.tenant_id).toBe(TENANT);
      expect(args.where.organization_id).toBeNull();
      expect(args.where).not.toHaveProperty('OR');
    }
  });

  it('ADR-006: a school with its own default system reads that system ranges', async () => {
    const { prisma, findMany } = await scaleStub([
      [{ grade_ranges: RANGES_A }],
    ]);

    await expect(loadGradeRanges(prisma, TENANT, 'org-a')).resolves.toEqual(
      RANGES_A,
    );
    expect(findMany).toHaveBeenCalledTimes(1);
    expect(findMany.mock.calls[0][0].where).toMatchObject({
      is_active: true,
      is_default: true,
    });
  });

  it('CTO-GRADE-SCALE-SCOPE-001: two eligible default systems are ambiguous, so no scale is read (no findFirst pick)', async () => {
    const { prisma, findMany } = await scaleStub([
      [{ grade_ranges: RANGES_A }, { grade_ranges: RANGES_B }],
    ]);

    await expect(loadGradeRanges(prisma, TENANT, null)).resolves.toBeNull();
    expect(findMany).toHaveBeenCalledTimes(1);
  });

  it('CTO-GRADE-SCALE-SCOPE-001: no default and exactly one active system reads its ranges', async () => {
    const { prisma, findMany } = await scaleStub([
      [],
      [{ grade_ranges: RANGES_B }],
    ]);

    await expect(loadGradeRanges(prisma, TENANT, null)).resolves.toEqual(
      RANGES_B,
    );
    expect(findMany).toHaveBeenCalledTimes(2);
    expect(findMany.mock.calls[1][0].where).toMatchObject({ is_active: true });
    expect(findMany.mock.calls[1][0].where).not.toHaveProperty('is_default');
  });

  it('CTO-GRADE-SCALE-SCOPE-001: no default and two active systems is not configured', async () => {
    const { prisma } = await scaleStub([
      [],
      [{ grade_ranges: RANGES_A }, { grade_ranges: RANGES_B }],
    ]);

    await expect(loadGradeRanges(prisma, TENANT, 'org-a')).resolves.toBeNull();
  });

  it('CTO-GRADE-SCALE-SCOPE-001: a non-array grade_ranges is not configured', async () => {
    const { prisma } = await scaleStub([[{ grade_ranges: 'not-an-array' }]]);

    await expect(loadGradeRanges(prisma, TENANT, null)).resolves.toBeNull();
  });

  it('ADR-006: one scale per distinct school, keyed by school (null = tenant-wide)', async () => {
    const findMany = jest.fn(
      async ({ where }: { where: { OR?: { organization_id: string }[] } }) => {
        const school = where.OR?.[1]?.organization_id ?? null;
        return [{ grade_ranges: school === 'org-a' ? RANGES_A : RANGES_B }];
      },
    );
    const prisma = await prismaStub({ grading_systems: { findMany } });

    const scales = await loadGradeRangesByOrganization(prisma, TENANT, [
      'org-a',
      'org-b',
      'org-a',
    ]);

    expect(scales.get('org-a')).toEqual(RANGES_A);
    expect(scales.get('org-b')).toEqual(RANGES_B);
    expect(scales.size).toBe(2);
    // one eligible system per school resolves in a single read each
    expect(findMany).toHaveBeenCalledTimes(2);
  });
});

describe('learnerOrganizationId (ADR-006)', () => {
  it('ADR-006: reads the learner school with { id, tenant_id }', async () => {
    const findFirst = jest.fn().mockResolvedValue({ organization_id: 'org-a' });
    const prisma = await prismaStub({ students: { findFirst } });

    await expect(learnerOrganizationId(prisma, TENANT, 'stu-1')).resolves.toBe(
      'org-a',
    );
    expect(findFirst).toHaveBeenCalledWith({
      where: { id: 'stu-1', tenant_id: TENANT },
      select: { organization_id: true },
    });
  });

  it('ADR-006: a learner not found in the tenant has no school (tenant-wide only)', async () => {
    const prisma = await prismaStub({
      students: { findFirst: jest.fn().mockResolvedValue(null) },
    });

    await expect(
      learnerOrganizationId(prisma, TENANT, 'missing'),
    ).resolves.toBeNull();
  });
});

/**
 * B1229-AC6 (features/feature-19, Screen Requirements): the fee-policy list and
 * get reads name the academic year, grade level and school of each version,
 * from relations of the caller's tenant and within the caller's school scope.
 */
import { FeePolicyService } from './fee-policy.service';
import type { PrismaService } from '../prisma/prisma.service';

const TENANT = '11111111-1111-4111-8111-111111111111';
const OTHER_TENANT = '22222222-2222-4222-8222-222222222222';
const ORG_A = '55555555-5555-4555-8555-555555555555';
const ORG_B = '66666666-6666-4666-8666-666666666666';
const schoolA = { tenantWide: false, organizationIds: [ORG_A] };

const row = (overrides: Record<string, unknown> = {}) => ({
  id: 'version-1',
  tenant_id: TENANT,
  organization_id: ORG_A,
  cohort_grade_level_id: 'grade-4',
  cohort_all_grades: false,
  created_at: new Date('2026-11-01T00:00:00Z'),
  academic_years: { name: '2027' },
  grade_levels: { name: 'Grade 4', organization_id: ORG_A },
  organizations: { schools: { name: 'Hill School', tenant_id: TENANT } },
  ...overrides,
});

describe('B1229-AC6 fee-policy reads name year, grade and school', () => {
  const findFirst = jest.fn();
  const findMany = jest.fn();
  const count = jest.fn(async () => 1);
  const service = new FeePolicyService({
    fee_policy_versions: { findFirst, findMany, count },
  } as Pick<PrismaService, 'fee_policy_versions'> as PrismaService);
  const names = {
    academic_year_name: '2027',
    cohort_grade_level_name: 'Grade 4',
    school_name: 'Hill School',
  };
  const include = {
    academic_years: { select: { name: true } },
    grade_levels: { select: { name: true, organization_id: true } },
    organizations: {
      select: {
        name: true,
        schools: { select: { name: true, tenant_id: true } },
      },
    },
  };

  beforeEach(() => {
    findFirst.mockReset();
    findMany.mockReset();
  });

  it('get: returns the three names, keeps the tenant and school predicates, leaks no relation', async () => {
    findFirst.mockResolvedValue(row());
    const read = await service.findOne('version-1', schoolA, TENANT);

    expect(read).toMatchObject(names);
    expect(read).not.toHaveProperty('academic_years');
    expect(read).not.toHaveProperty('grade_levels');
    expect(read).not.toHaveProperty('organizations');
    expect(findFirst).toHaveBeenCalledWith({
      where: {
        id: 'version-1',
        tenant_id: TENANT,
        OR: [{ organization_id: { in: [ORG_A] } }, { organization_id: null }],
      },
      include,
    });
  });

  it('list: every row carries the three names', async () => {
    findMany.mockResolvedValue([row()]);
    const page = await service.list({}, schoolA, TENANT);

    expect(page.data[0]).toMatchObject(names);
    expect(page.data[0]).not.toHaveProperty('grade_levels');
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ include }));
  });

  it('a school of another tenant is not named', async () => {
    findFirst.mockResolvedValue(
      row({
        organizations: {
          schools: { name: 'Elsewhere', tenant_id: OTHER_TENANT },
        },
      }),
    );
    const read = await service.findOne('version-1', schoolA, TENANT);
    expect(read).toMatchObject({ school_name: null });
  });

  it.each([ORG_A, null])(
    'a grade level of a school outside the caller scope is not named (version school %s)',
    async (organizationId) => {
      findFirst.mockResolvedValue(
        row({
          organization_id: organizationId,
          grade_levels: { name: 'Grade 4', organization_id: ORG_B },
        }),
      );
      const read = await service.findOne('version-1', schoolA, TENANT);
      expect(read).toMatchObject({ cohort_grade_level_name: null });
    },
  );

  it('a tenant-wide grade level is named, and no grade or school means null', async () => {
    findFirst.mockResolvedValueOnce(
      row({ grade_levels: { name: 'Grade 4', organization_id: null } }),
    );
    await expect(
      service.findOne('version-1', schoolA, TENANT),
    ).resolves.toMatchObject({ cohort_grade_level_name: 'Grade 4' });

    findFirst.mockResolvedValueOnce(
      row({
        organization_id: null,
        cohort_grade_level_id: null,
        cohort_all_grades: true,
        grade_levels: null,
        organizations: null,
      }),
    );
    await expect(
      service.findOne('version-1', schoolA, TENANT),
    ).resolves.toMatchObject({
      cohort_grade_level_name: null,
      school_name: null,
    });
  });

  it('update: returns the version row alone, without names or relations', async () => {
    const draft = {
      id: 'version-1',
      tenant_id: TENANT,
      organization_id: ORG_A,
      revision: 1,
      status: 'draft',
      name: 'Tuition',
      cohort_grade_level_id: null,
      cohort_all_grades: true,
      currency: 'KES',
      due_rule: null,
      due_offset: null,
      discount_precedence: [],
      fee_structure_ids: [],
      fee_item_ids: [],
    };
    findFirst.mockImplementation(async (args: { include?: unknown }) =>
      args.include ? row() : draft,
    );
    const tx = {
      fee_policy_versions: { updateMany: jest.fn(async () => ({ count: 1 })) },
      audit_logs: { create: jest.fn(async () => ({})) },
    };
    const updating = new FeePolicyService({
      fee_policy_versions: { findFirst },
      $transaction: (run: (client: typeof tx) => Promise<void>) => run(tx),
    } as object as PrismaService);
    const written = await updating.update(
      'user-1',
      'version-1',
      { expected_revision: 1, name: 'Tuition' },
      schoolA,
      TENANT,
    );

    expect(written).toEqual(draft);
  });
});

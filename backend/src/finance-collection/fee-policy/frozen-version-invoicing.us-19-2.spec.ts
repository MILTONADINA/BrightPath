import { BadRequestException } from '@nestjs/common';
import { resolveFrozenFeeVersion } from '../../finance/bulk-invoice-preflight.helper';

/**
 * US-19.2 (backend half) / BP-BLUEPRINT-0251-R01-AC-001 / O-19-1: invoicing
 * consumes one frozen PUBLISHED fee-policy version and references it without
 * republishing; a draft can never issue, and the version's own currency and
 * frozen amounts are used, never the live fee or a default currency.
 */
const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const YEAR = '33333333-3333-4333-8333-333333333333';
const FEE_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const FEE_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const scope = { tenantWide: false, organizationIds: [SCHOOL] };

function version(overrides: Record<string, unknown> = {}) {
  return {
    id: 'v-2',
    policy_id: 'p-1',
    version_no: 2,
    status: 'published',
    organization_id: SCHOOL,
    currency: 'KES',
    cohort_all_grades: false,
    cohort_grade_level_id: 'g-1',
    fee_structure_ids: [FEE_A, FEE_B],
    fee_item_ids: [],
    lines: [
      {
        fee_structure_id: FEE_A,
        name: 'Tuition',
        category: 't',
        amount: '1500.00',
      },
      {
        fee_structure_id: FEE_B,
        name: 'Meals',
        category: 'm',
        amount: '300.00',
      },
    ],
    ...overrides,
  };
}

function prismaWith(rows: unknown[]) {
  return {
    fee_policy_versions: { findMany: jest.fn().mockResolvedValue(rows) },
  };
}

const args = { academicYearId: YEAR, feeIds: [FEE_B, FEE_A] };

describe('US-19.2 invoicing consumes the frozen published version', () => {
  it('reads only published versions of the caller schools', async () => {
    const prisma = prismaWith([version()]);
    await resolveFrozenFeeVersion(prisma as never, TENANT, scope, args);
    const where = prisma.fee_policy_versions.findMany.mock.calls[0][0].where;
    expect(where).toMatchObject({
      tenant_id: TENANT,
      academic_year_id: YEAR,
      status: 'published',
      organization_id: { in: [SCHOOL] },
    });
  });

  it('refuses when only a draft exists (no published version matches)', async () => {
    await expect(
      resolveFrozenFeeVersion(prismaWith([]) as never, TENANT, scope, args),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('uses the latest published version of the policy, with its frozen amounts and currency', async () => {
    const prisma = prismaWith([
      version(),
      version({ id: 'v-1', version_no: 1, currency: 'UGX' }),
    ]);
    const frozen = await resolveFrozenFeeVersion(
      prisma as never,
      TENANT,
      scope,
      args,
    );
    expect(frozen.id).toBe('v-2');
    expect(frozen.currency).toBe('KES');
    expect(frozen.lines.get(FEE_A)).toEqual({
      name: 'Tuition',
      amount: '1500.00',
    });
    expect(frozen.cohortGradeLevelId).toBe('g-1');
  });

  it('refuses when two different policies cover the same fees (ambiguous)', async () => {
    const prisma = prismaWith([
      version(),
      version({ id: 'v-9', policy_id: 'p-2' }),
    ]);
    await expect(
      resolveFrozenFeeVersion(prisma as never, TENANT, scope, args),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('refuses a version that covers more fees than selected', async () => {
    const prisma = prismaWith([
      version({
        fee_structure_ids: [
          FEE_A,
          FEE_B,
          'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
        ],
      }),
    ]);
    await expect(
      resolveFrozenFeeVersion(prisma as never, TENANT, scope, args),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('refuses a tenant-wide version or one without a currency', async () => {
    await expect(
      resolveFrozenFeeVersion(
        prismaWith([version({ organization_id: null })]) as never,
        TENANT,
        scope,
        args,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      resolveFrozenFeeVersion(
        prismaWith([version({ currency: null })]) as never,
        TENANT,
        scope,
        args,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('refuses a version whose frozen line lacks an exact amount', async () => {
    const prisma = prismaWith([
      version({
        lines: [
          { fee_structure_id: FEE_A, name: 'Tuition', amount: '1500' },
          { fee_structure_id: FEE_B, name: 'Meals', amount: '300.00' },
        ],
      }),
    ]);
    await expect(
      resolveFrozenFeeVersion(prisma as never, TENANT, scope, args),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});

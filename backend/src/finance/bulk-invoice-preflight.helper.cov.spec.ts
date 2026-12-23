import { BadRequestException } from '@nestjs/common';
import { resolveFrozenFeeVersion } from './bulk-invoice-preflight.helper';

const scope = { tenantWide: false, organizationIds: ['sch'] } as never;

function row(over: Record<string, unknown> = {}) {
  return {
    id: 'ver-1',
    policy_id: 'pol-1',
    organization_id: 'sch',
    currency: 'KES',
    version_no: 2,
    fee_structure_ids: ['fee-1'],
    cohort_all_grades: true,
    cohort_grade_level_id: 'grade-1',
    fee_item_ids: [],
    lines: [{ fee_structure_id: 'fee-1', name: 'Tuition', amount: '10.00' }],
    ...over,
  };
}

/** One lookup reads the candidate policies and then each one's latest version. */
const lookups = (...answers: unknown[][]) =>
  answers.reduce<jest.Mock>(
    (mock, rows) =>
      mock.mockResolvedValueOnce(rows).mockResolvedValueOnce(rows),
    jest.fn(),
  );

describe('resolveFrozenFeeVersion refusals', () => {
  it('refuses when no published version covers the fees', async () => {
    const prisma = {
      fee_policy_versions: { findMany: jest.fn().mockResolvedValue([]) },
    };
    await expect(
      resolveFrozenFeeVersion(prisma as never, 'tenant-1', scope, {
        academicYearId: 'ay-1',
        feeIds: ['fee-1'],
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('refuses two policies and a version with no school currency', async () => {
    const prisma = {
      fee_policy_versions: {
        findMany: lookups(
          [
            row({ policy_id: 'pol-1' }),
            row({ id: 'ver-2', policy_id: 'pol-2' }),
          ],
          [row({ currency: 'ke' })],
        ),
      },
    };
    const args = { academicYearId: 'ay-1', feeIds: ['fee-1'] };
    await expect(
      resolveFrozenFeeVersion(prisma as never, 'tenant-1', scope, args),
    ).rejects.toThrow(/More than one published/);
    await expect(
      resolveFrozenFeeVersion(prisma as never, 'tenant-1', scope, args),
    ).rejects.toThrow(/no school or currency/);
  });

  it('ignores a non-array line list and a line that is not exact money', async () => {
    const prisma = {
      fee_policy_versions: {
        findMany: lookups(
          [row({ lines: null })],
          [
            row({
              lines: [
                null,
                { fee_structure_id: 'fee-1', name: 'Tuition', amount: '10' },
              ],
            }),
          ],
        ),
      },
    };
    const args = { academicYearId: 'ay-1', feeIds: ['fee-1'] };
    await expect(
      resolveFrozenFeeVersion(prisma as never, 'tenant-1', scope, args),
    ).rejects.toThrow(/no frozen line/);
    await expect(
      resolveFrozenFeeVersion(prisma as never, 'tenant-1', scope, args),
    ).rejects.toThrow(/no frozen line/);
  });

  it('returns the frozen lines and a grade cohort when the version is exact', async () => {
    const prisma = {
      fee_policy_versions: {
        findMany: jest.fn().mockResolvedValue([
          row({
            cohort_all_grades: false,
            version_no: 1,
            policy_id: 'pol-1',
          }),
          row({ version_no: 3, cohort_all_grades: false }),
        ]),
      },
    };
    const frozen = await resolveFrozenFeeVersion(
      prisma as never,
      'tenant-1',
      scope,
      {
        academicYearId: 'ay-1',
        feeIds: ['fee-1'],
      },
    );
    expect(frozen).toMatchObject({
      id: 'ver-1',
      organizationId: 'sch',
      currency: 'KES',
      cohortGradeLevelId: 'grade-1',
    });
    expect(frozen.lines.get('fee-1')).toEqual({
      name: 'Tuition',
      amount: '10.00',
    });
    expect(prisma.fee_policy_versions.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 'tenant-1',
          organization_id: { in: ['sch'] },
        }),
      }),
    );
  });
});

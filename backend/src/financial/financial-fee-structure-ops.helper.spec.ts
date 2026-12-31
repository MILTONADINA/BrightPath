import { ConflictException } from '@nestjs/common';
import {
  createLegacyFeeStructure,
  listLegacyFeeStructures,
  updateLegacyFeeStructure,
} from './financial-fee-structure-ops.helper';

describe('legacy fee create serialized replay', () => {
  const data = {
    academic_year_id: 'year-1',
    name: 'Tuition',
    category: 'tuition',
    amount: '5000.00',
    billing_frequency: 'termly',
    fee_type: 'recurring',
  };

  function prismaWith(existing: Record<string, unknown>) {
    const prisma = {
      $queryRaw: jest.fn().mockResolvedValue([]),
      $executeRaw: jest.fn().mockResolvedValue(1),
      academic_years: {
        findFirst: jest.fn().mockResolvedValue({ id: 'year-1' }),
      },
      grade_levels: { findFirst: jest.fn() },
      fee_structures: {
        findFirst: jest.fn().mockResolvedValue(existing),
        create: jest.fn(),
      },
      $transaction: jest.fn(),
    };
    prisma.$transaction.mockImplementation(
      (work: (tx: typeof prisma) => unknown) => work(prisma),
    );
    return prisma;
  }

  const exact = {
    id: 'fee-1',
    amount: '5000.00',
    billing_frequency: 'termly',
    fee_type: 'recurring',
    is_mandatory: true,
    is_active: true,
  };

  it('returns an exact prior effect without another insert', async () => {
    const prisma = prismaWith(exact);
    await expect(
      createLegacyFeeStructure(prisma as never, 'tenant-1', data, {
        tenantWide: true,
        organizationIds: [],
      }),
    ).resolves.toEqual(exact);
    expect(prisma.fee_structures.create).not.toHaveBeenCalled();
  });

  it('409s a natural-key replay with changed effect terms', async () => {
    const prisma = prismaWith({ ...exact, amount: '4000.00' });
    await expect(
      createLegacyFeeStructure(prisma as never, 'tenant-1', data, {
        tenantWide: true,
        organizationIds: [],
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.fee_structures.create).not.toHaveBeenCalled();
  });
});

describe('legacy fee update catalogue serialization', () => {
  it('holds the tenant catalogue lock across FK validation and the write', async () => {
    const events: string[] = [];
    const tx = {
      $executeRaw: jest.fn().mockImplementation(async () => {
        events.push('catalog-lock');
        return 1;
      }),
      fee_structures: {
        findFirst: jest.fn().mockImplementation(async (args) => {
          // FR-019.f: nobody names this fee as replaced.
          if (args.where.lineage_id) {
            events.push('replacement-read');
            return null;
          }
          events.push('fee-read');
          return { id: 'fee-1', organization_id: 'school-a' };
        }),
        updateMany: jest.fn().mockImplementation(async () => {
          events.push('fee-write');
          return { count: 1 };
        }),
      },
      grade_levels: {
        findFirst: jest.fn().mockImplementation(async () => {
          events.push('grade-validation');
          return { id: 'grade-1' };
        }),
      },
      academic_years: { findFirst: jest.fn() },
      finance_fee_items: { findFirst: jest.fn().mockResolvedValue(null) },
      // The structure is not in use: no invoice line, no published version.
      invoice_items: { findFirst: jest.fn().mockResolvedValue(null) },
      fee_policy_versions: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    const prisma = {
      $transaction: jest
        .fn()
        .mockImplementation((work: (client: typeof tx) => unknown) => work(tx)),
      fee_structures: {
        findFirst: jest.fn(() => {
          throw new Error('fee read escaped the catalogue transaction');
        }),
        updateMany: jest.fn(() => {
          throw new Error('fee write escaped the catalogue transaction');
        }),
      },
    };

    await expect(
      updateLegacyFeeStructure(
        prisma as never,
        'tenant-1',
        'fee-1',
        { grade_level_id: 'grade-1' },
        { tenantWide: true, organizationIds: [] },
      ),
    ).resolves.toEqual({ count: 1 });

    expect(events).toEqual([
      'catalog-lock',
      'fee-read',
      'grade-validation',
      'replacement-read',
      'fee-write',
    ]);
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(prisma.fee_structures.findFirst).not.toHaveBeenCalled();
    expect(prisma.fee_structures.updateMany).not.toHaveBeenCalled();
  });

  it('does not serialize the read-only catalogue behind the write lock', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const prisma = {
      fee_structures: { findMany },
      $transaction: jest.fn(() => {
        throw new Error('read-only catalogue acquired the write lock');
      }),
    };

    await expect(
      listLegacyFeeStructures(prisma as never, 'tenant-1', {
        tenantWide: true,
        organizationIds: [],
      }),
    ).resolves.toEqual([]);
    expect(findMany).toHaveBeenCalledTimes(1);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});

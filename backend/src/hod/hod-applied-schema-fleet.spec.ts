import { PendingMigrationException } from '../common/pending-schema.helper';
import { PrismaService } from '../prisma/prisma.service';
import { HodAnalyticsService } from './hod-analytics.service';
import {
  findAppliedHodDepartment,
  findAppliedDepartmentSubjects,
  findAppliedDelegations,
} from './hod-applied-schema.helper';
import { findCallerHodDepartment } from './hod-capabilities.helper';
import { assertCanVerifyGrades } from './hod-headship';

/**
 * The BP-GRADE-APPROVE-001 grant read is stubbed as held here (these mocks do
 * not apply where-predicates); hod-grade-verify-capability.FR-002.spec.ts and
 * grade-review-target.FR-014.spec.ts exercise it against a predicate fake.
 */
jest.mock('./hod-grade-verify-capability.helper', () => ({
  ...jest.requireActual<object>('./hod-grade-verify-capability.helper'),
  requireGradeReviewSchools: jest.fn().mockResolvedValue(['held-school']),
}));

const missingColumn = (column: string) => ({
  code: 'P2022',
  message: `The column ${column} does not exist in the current database`,
});

describe('R122 HOD applied-schema fleet', () => {
  it('projects both capability department reads away from dropped school_id', async () => {
    const calls: Array<Record<string, unknown>> = [];
    const prisma = {
      staff: { findFirst: jest.fn().mockResolvedValue({ id: 'staff-1' }) },
      departments: {
        findFirst: jest.fn(async (args) => {
          calls.push(args);
          return { id: 'dept-1' };
        }),
        findMany: jest.fn(async (args) => {
          if (args.omit) calls.push(args);
          return args.where.id?.in
            ? [{ id: 'dept-1', organization_id: null }]
            : [];
        }),
      },
      department_delegations: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'delegation-1',
            department_id: 'dept-1',
            created_at: new Date('2026-01-01'),
          },
        ]),
      },
    } as unknown as PrismaService;

    await findCallerHodDepartment(
      prisma,
      'user-1',
      'tenant-1',
      ['teacher'],
      [{ role: 'teacher', organization_id: null }],
    );

    expect(calls).toHaveLength(2);
    expect(calls[0]).toMatchObject({ omit: { school_id: true } });
    expect(calls[1]).toMatchObject({ omit: { school_id: true } });
  });

  it('projects shared HOD department reads to applied columns', async () => {
    const findFirst = jest.fn().mockResolvedValue({ id: 'dept-1' });
    await findAppliedHodDepartment(
      { departments: { findFirst } } as unknown as PrismaService,
      { id: 'dept-1', tenant_id: 'tenant-1' },
    );
    expect(findFirst).toHaveBeenCalledWith({
      where: { id: 'dept-1', tenant_id: 'tenant-1' },
      omit: { school_id: true },
    });
  });

  it('turns desired-only analytics columns into the explicit pending-schema state', async () => {
    const service = new HodAnalyticsService({
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tenant-1' }),
      },
      departments: {
        findFirst: jest.fn().mockResolvedValue({
          name: 'Maths',
          organization_id: null,
          head_of_department_id: null,
        }),
      },
      subjects: {
        findMany: jest
          .fn()
          .mockRejectedValue(missingColumn('subjects.department_id')),
      },
    } as unknown as PrismaService);

    await expect(
      service.coursesList(
        'admin-1',
        'dept-1',
        ['admin'],
        [{ role: 'admin', organization_id: null }],
      ),
    ).rejects.toBeInstanceOf(PendingMigrationException);
  });

  it('fails delegation and department-subject reads closed on desired-only columns', async () => {
    const prisma = {
      department_delegations: {
        findMany: jest
          .fn()
          .mockRejectedValue(
            missingColumn('department_delegations.permission_key'),
          ),
      },
      subjects: {
        findMany: jest
          .fn()
          .mockRejectedValue(missingColumn('subjects.department_id')),
      },
    } as unknown as PrismaService;

    await expect(
      findAppliedDelegations(prisma, 'dept-1', 'tenant-1'),
    ).rejects.toBeInstanceOf(PendingMigrationException);
    await expect(
      findAppliedDepartmentSubjects(prisma, 'dept-1', 'tenant-1'),
    ).rejects.toBeInstanceOf(PendingMigrationException);
  });

  it('fails grade ownership verification closed when department_id is unavailable', async () => {
    const prisma = {
      staff: { findFirst: jest.fn().mockResolvedValue({ id: 'staff-1' }) },
      departments: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            { id: 'dept-1', created_at: new Date('2026-01-01') },
          ]),
      },
      department_delegations: { findMany: jest.fn().mockResolvedValue([]) },
      grades: {
        findMany: jest
          .fn()
          .mockRejectedValue(missingColumn('subjects.department_id')),
      },
    } as unknown as PrismaService;

    await expect(
      assertCanVerifyGrades(
        prisma,
        ['grade-1'],
        'tenant-1',
        'user-1',
        ['hod'],
        [{ role: 'hod', organization_id: null }],
      ),
    ).rejects.toBeInstanceOf(PendingMigrationException);
  });
});

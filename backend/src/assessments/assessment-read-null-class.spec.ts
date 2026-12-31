import { findReadableAssessments } from './assessment-read.helper';
import { staffedAt } from '../teacher/teaching-assignee.spec-helper';

/**
 * Adjudication repro (INV-TENANCY-013 / INV-AUTHZ-021; cycle-1 r4 medium,
 * cycle-2 r1 medium). A teacher whose assignment has class_sections.class_id
 * NULL gets the read predicate `class_section_id: null`. Prisma renders that as
 * IS NULL, so unlinked assessments of other teachers for the same subject are
 * listed, while the detail path fails closed on a null class.
 */
describe('teacher list scope with a null class_id', () => {
  function prismaWithAssignments(assignments: unknown[]) {
    return staffedAt(
      {
        user_roles: {
          findMany: jest
            .fn()
            .mockResolvedValue([{ role: 'teacher', organization_id: null }]),
        },
        class_subjects: {
          findMany: jest.fn().mockResolvedValue(assignments),
          findFirst: jest.fn().mockResolvedValue(null),
        },
        classes: { findFirst: jest.fn().mockResolvedValue(null) },
        tenants: {
          findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }),
        },
        hod_assignments: { findMany: jest.fn().mockResolvedValue([]) },
        staff: { findFirst: jest.fn().mockResolvedValue(null) },
        assessments: {
          count: jest.fn().mockResolvedValue(0),
          findMany: jest.fn().mockResolvedValue([]),
        },
        $queryRaw: jest.fn(),
      },
      'school-1',
    ) as never;
  }

  function scopeOr(prisma: unknown): Array<Record<string, unknown>> {
    const where = (prisma as { assessments: { findMany: jest.Mock } })
      .assessments.findMany.mock.calls[0][0].where as {
      OR?: Array<Record<string, unknown>>;
    };
    return where.OR ?? [];
  }

  it('never admits class_section_id IS NULL into the teacher read predicate', async () => {
    const prisma = prismaWithAssignments([
      {
        subject_id: 's1',
        class_sections: {
          classes: { organization_id: 'school-1' },
          class_id: null,
        },
      },
    ]);

    await findReadableAssessments(
      prisma,
      't1',
      {},
      { userId: 'teacher-1', roles: ['teacher'] },
    );

    const where = (
      prisma as unknown as {
        assessments: { findMany: jest.Mock };
      }
    ).assessments.findMany.mock.calls[0][0].where as {
      OR?: Array<Record<string, unknown>>;
    };
    expect(where.OR ?? []).not.toContainEqual(
      expect.objectContaining({ class_section_id: null }),
    );
  });

  it('control: a section with a null class grants nothing (deny-all, not IS NULL)', async () => {
    const prisma = prismaWithAssignments([
      {
        class_section_id: 'sec-unlinked',
        subject_id: 's1',
        class_sections: {
          classes: { organization_id: 'school-1' },
          id: 'sec-unlinked',
          class_id: null,
        },
      },
    ]);

    await findReadableAssessments(
      prisma,
      't1',
      {},
      { userId: 'teacher-1', roles: ['teacher'] },
    );

    expect(scopeOr(prisma)).toEqual([{ id: { in: [] } }]);
  });

  it('positive control: a linked class still grants its own class and subject only', async () => {
    const prisma = prismaWithAssignments([
      {
        class_section_id: 'sec-unlinked',
        subject_id: 's1',
        class_sections: {
          classes: { organization_id: 'school-1' },
          id: 'sec-unlinked',
          class_id: null,
        },
      },
      {
        class_section_id: 'sec-2',
        subject_id: 's2',
        class_sections: {
          classes: { organization_id: 'school-1' },
          id: 'sec-2',
          class_id: 'c2',
        },
      },
    ]);

    await findReadableAssessments(
      prisma,
      't1',
      {},
      { userId: 'teacher-1', roles: ['teacher'] },
    );

    expect(scopeOr(prisma)).toEqual([
      { class_section_id: 'c2', subject_id: 's2' },
    ]);
  });
});

import { findReadableAssessments } from './assessment-read.helper';
import { staffedAt } from '../teacher/teaching-assignee.spec-helper';

/**
 * Adjudication repro (INV-AUTHZ-021 falsifier: "a teacher discovering a class
 * through a current timetable assignment but being denied ... because no
 * duplicate class_subjects row exists"; cycle-2 r1 low, r3 medium, r4 low).
 * The detail/mutate path admits a timetable-only assignment through
 * loadEffectiveTeachingAssignments, but the list scope (readScope) reads only
 * class_subjects, so the same teacher gets a deny-all list.
 */
describe('teacher list scope for a timetable-only assignment', () => {
  function prismaWithTimetable(timetableRows: unknown[]) {
    return staffedAt(
      {
        user_roles: {
          findMany: jest
            .fn()
            .mockResolvedValue([{ role: 'teacher', organization_id: null }]),
        },
        class_subjects: { findMany: jest.fn().mockResolvedValue([]) },
        staff: { findFirst: jest.fn().mockResolvedValue({ id: 'staff-1' }) },
        timetable_entries: {
          findMany: jest.fn().mockResolvedValue(timetableRows),
        },
        classes: { findFirst: jest.fn().mockResolvedValue(null) },
        tenants: {
          findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }),
        },
        hod_assignments: { findMany: jest.fn().mockResolvedValue([]) },
        assessments: {
          count: jest.fn().mockResolvedValue(0),
          findMany: jest.fn().mockResolvedValue([]),
        },
        $queryRaw: jest.fn(),
      },
      'school-1',
    ) as never;
  }

  function scopeOr(prisma: unknown): unknown {
    const where = (prisma as { assessments: { findMany: jest.Mock } })
      .assessments.findMany.mock.calls[0][0].where as { OR?: unknown };
    return where.OR;
  }

  const currentTimetableRow = {
    class_section_id: 'sec-1',
    subject_id: 's1',
    class_sections: {
      classes: { organization_id: 'school-1' },
      id: 'sec-1',
      class_id: 'c1',
    },
    subjects: { id: 's1' },
  };

  it('does not return a deny-all predicate when a current timetable assignment exists', async () => {
    const prisma = prismaWithTimetable([currentTimetableRow]);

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
    expect(where.OR).not.toEqual([{ id: { in: [] } }]);
  });

  it('positive control: the timetable assignment admits its own class and subject', async () => {
    const prisma = prismaWithTimetable([currentTimetableRow]);

    await findReadableAssessments(
      prisma,
      't1',
      {},
      { userId: 'teacher-1', roles: ['teacher'] },
    );

    expect(scopeOr(prisma)).toEqual([
      { class_section_id: 'c1', subject_id: 's1' },
    ]);
  });
});

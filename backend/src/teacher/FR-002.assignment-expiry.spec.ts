// Row FR-002 (BP-ACADEMIC-ASSIGNMENT-001): a teacher acting after a subject
// assignment expires is denied. The teaching-relationship loader is the single
// source for grade and attendance authorization, so the expiry predicate is
// proven there with a Prisma double that evaluates the query's where clause.
import { loadEffectiveTeachingAssignments } from './teacher-effective-assignment.helper';
import { startOfTenantLocalDay } from '../common/tenant-timezone.util';
import { staffedAt } from './teaching-assignee.spec-helper';

jest.mock('../common/tenant-timezone.util', () => ({
  startOfTenantLocalDay: jest.fn(),
  resolveTenantLocalDate: () => Promise.resolve('2026-11-10'),
}));

const TODAY = new Date('2026-11-10T00:00:00.000Z');
const TENANT = 'tenant-1';
const USER = 'user-teacher';

type ClassSubjectRow = {
  tenant_id: string;
  teacher_id: string;
  class_section_id: string;
  subject_id: string;
  effective_to: Date | null;
};

function section(id: string) {
  return {
    id,
    class_id: null,
    name: `Section ${id}`,
    class_teacher_id: null,
    grade_levels: null,
    programs: null,
    classes: { organization_id: 'org-1', class_teacher_id: null },
    _count: { student_enrollments: 0 },
  };
}

// Evaluates only the predicates the loader sends for class_subjects: the tenant
// and teacher equality, and the open-ended OR for effective_to.
function matchesClassSubjectWhere(row: ClassSubjectRow, where: any): boolean {
  if (
    row.tenant_id !== where.tenant_id ||
    row.teacher_id !== where.teacher_id
  ) {
    return false;
  }
  if (!Array.isArray(where.OR)) return true;
  return where.OR.some((clause: any) => {
    if (clause.effective_to === null) return row.effective_to === null;
    if (clause.effective_to && 'gte' in clause.effective_to) {
      return (
        row.effective_to !== null &&
        row.effective_to.getTime() >= clause.effective_to.gte.getTime()
      );
    }
    return false;
  });
}

function prismaDouble(rows: ClassSubjectRow[]) {
  return staffedAt(
    {
      staff: {
        findFirst: jest.fn().mockResolvedValue({ id: 'staff-1' }),
      },
      class_subjects: {
        findMany: jest.fn(async ({ where }: any) =>
          rows
            .filter((row) => matchesClassSubjectWhere(row, where))
            .map((row) => ({
              class_section_id: row.class_section_id,
              subject_id: row.subject_id,
              class_sections: section(row.class_section_id),
              subjects: {
                id: row.subject_id,
                name: 'Maths',
                code: 'MATH',
                category: null,
              },
            })),
        ),
      },
      timetable_entries: {
        findMany: jest.fn().mockResolvedValue([]),
      },
    },
    'org-1',
  ) as any;
}

function row(sectionId: string, effectiveTo: Date | null): ClassSubjectRow {
  return {
    tenant_id: TENANT,
    teacher_id: USER,
    class_section_id: sectionId,
    subject_id: 'subject-math',
    effective_to: effectiveTo,
  };
}

describe('FR-002 BP-ACADEMIC-ASSIGNMENT-001: an expired subject assignment does not authorize the teacher', () => {
  beforeEach(() => {
    (startOfTenantLocalDay as jest.Mock).mockResolvedValue(TODAY);
  });

  it('keeps an open-ended assignment as the teacher’s current relationship', async () => {
    const prisma = prismaDouble([row('sec-open', null)]);
    const result = await loadEffectiveTeachingAssignments(prisma, TENANT, USER);
    expect(result.map((a) => a.classSectionId)).toEqual(['sec-open']);
  });

  it('denies a teacher whose assignment ended before the tenant-local day', async () => {
    const prisma = prismaDouble([
      row('sec-expired', new Date('2026-11-09T00:00:00.000Z')),
    ]);
    const result = await loadEffectiveTeachingAssignments(prisma, TENANT, USER);
    expect(result).toEqual([]);
  });

  it('keeps an assignment that ends on the tenant-local day (inclusive boundary)', async () => {
    const prisma = prismaDouble([row('sec-last-day', TODAY)]);
    const result = await loadEffectiveTeachingAssignments(prisma, TENANT, USER);
    expect(result.map((a) => a.classSectionId)).toEqual(['sec-last-day']);
  });

  it('separates expired from current assignments for the same teacher', async () => {
    const prisma = prismaDouble([
      row('sec-expired', new Date('2026-10-01T00:00:00.000Z')),
      row('sec-current', new Date('2027-07-30T00:00:00.000Z')),
      row('sec-open', null),
    ]);
    const result = await loadEffectiveTeachingAssignments(prisma, TENANT, USER);
    expect(result.map((a) => a.classSectionId).sort()).toEqual([
      'sec-current',
      'sec-open',
    ]);
  });

  it('sends the tenant and teacher predicates with the expiry predicate in the one query', async () => {
    const prisma = prismaDouble([]);
    await loadEffectiveTeachingAssignments(prisma, TENANT, USER);
    const where = prisma.class_subjects.findMany.mock.calls[0][0].where;
    expect(where).toMatchObject({ tenant_id: TENANT, teacher_id: USER });
    expect(where.OR).toEqual([
      { effective_to: null },
      { effective_to: { gte: TODAY } },
    ]);
  });
});

import { loadAssessmentRosterPage } from './teacher-assessment-roster.helper';

function studentRow(id: string, studentId: string) {
  return {
    id,
    student_id: studentId,
    students: {
      admission_number: `ADM-${studentId}`,
      profiles: { full_name: `Name ${studentId}` },
    },
  };
}

describe('loadAssessmentRosterPage', () => {
  it('prefers the assessment term, ignores another term, and only uses one null-term fallback', async () => {
    const candidates = [
      { id: 'e-old', student_id: 'student-1', term_id: 'term-old' },
      { id: 'e-legacy-shadowed', student_id: 'student-1', term_id: null },
      { id: 'e-current', student_id: 'student-1', term_id: 'term-current' },
      { id: 'e-wrong-only', student_id: 'student-2', term_id: 'term-old' },
      { id: 'e-legacy', student_id: 'student-3', term_id: null },
      { id: 'e-ambiguous-a', student_id: 'student-4', term_id: null },
      { id: 'e-ambiguous-b', student_id: 'student-4', term_id: null },
      { id: 'e-exact-a', student_id: 'student-5', term_id: 'term-current' },
      { id: 'e-exact-b', student_id: 'student-5', term_id: 'term-current' },
    ];
    const enrollmentFindMany = jest.fn(async (query: any) => {
      if (query.select) return candidates;
      return query.where.id.in.map((id: string) => {
        const ref = candidates.find((row) => row.id === id)!;
        return studentRow(ref.id, ref.student_id);
      });
    });
    const allGrades = [
      {
        student_id: 'student-1',
        term_id: 'term-old',
        marks_obtained: { toNumber: () => 20 },
        letter_grade: 'D',
      },
      {
        student_id: 'student-1',
        term_id: 'term-current',
        marks_obtained: { toNumber: () => 91 },
        letter_grade: 'A',
      },
    ];
    const gradeFindMany = jest.fn(async (query: any) =>
      allGrades.filter(
        (grade) =>
          grade.term_id === query.where.term_id &&
          query.where.student_id.in.includes(grade.student_id),
      ),
    );
    const prisma = {
      student_enrollments: { findMany: enrollmentFindMany },
      grades: { findMany: gradeFindMany },
    } as any;

    const result = await loadAssessmentRosterPage(
      prisma,
      {
        assessmentId: 'assessment-1',
        tenantId: 'tenant-1',
        classId: 'class-1',
        termId: 'term-current',
      },
      { limit: 100 },
    );

    expect(result.students.map((student) => student.student_id)).toEqual([
      'student-1',
      'student-3',
    ]);
    expect(result.students[0]).toMatchObject({
      id: 'e-current',
      marks: 91,
      grade: 'A',
    });
    expect(result.students[1]).toMatchObject({ id: 'e-legacy' });
    const candidateQuery = enrollmentFindMany.mock.calls[0][0];
    expect(candidateQuery.where.OR).toEqual([
      { term_id: 'term-current' },
      { term_id: null },
    ]);
    expect(candidateQuery.take).toBe(100);
    expect(gradeFindMany.mock.calls[0][0].where.term_id).toBe('term-current');
  });

  it('returns all 101 students and grades across two max-100 pages', async () => {
    const candidates = Array.from({ length: 101 }, (_, index) => {
      const sequence = String(index + 1).padStart(3, '0');
      return {
        id: `enrollment-${sequence}`,
        student_id: `student-${sequence}`,
        term_id: 'term-1',
      };
    });
    const candidateQueries: any[] = [];
    const enrollmentFindMany = jest.fn(async (query: any) => {
      if (!query.select) {
        return query.where.id.in.map((id: string) => {
          const ref = candidates.find((row) => row.id === id)!;
          return studentRow(ref.id, ref.student_id);
        });
      }
      candidateQueries.push(query);
      let rows = candidates.filter(
        (row) =>
          !query.where.student_id?.gt ||
          row.student_id > query.where.student_id.gt,
      );
      if (query.cursor) {
        const cursorIndex = rows.findIndex((row) => row.id === query.cursor.id);
        rows = rows.slice(cursorIndex + query.skip);
      }
      return rows.slice(0, query.take);
    });
    const gradeFindMany = jest.fn(async (query: any) =>
      query.where.student_id.in.map((studentId: string) => ({
        student_id: studentId,
        marks_obtained: { toNumber: () => Number(studentId.slice(-3)) },
        letter_grade: 'A',
      })),
    );
    const prisma = {
      student_enrollments: { findMany: enrollmentFindMany },
      grades: { findMany: gradeFindMany },
    } as any;
    const context = {
      assessmentId: 'assessment-1',
      tenantId: 'tenant-1',
      classId: 'class-1',
      termId: 'term-1',
    };

    const first = await loadAssessmentRosterPage(prisma, context, {
      limit: 100,
    });
    const second = await loadAssessmentRosterPage(prisma, context, {
      limit: 100,
      after: first.nextCursor!,
    });

    expect(first.students).toHaveLength(100);
    expect(first.hasMore).toBe(true);
    expect(first.nextCursor).toBe('student-100');
    expect(second.students).toHaveLength(1);
    expect(second.students[0]).toMatchObject({
      student_id: 'student-101',
      marks: 101,
    });
    expect(second.hasMore).toBe(false);
    expect([...first.students, ...second.students]).toHaveLength(101);
    expect(candidateQueries.every((query) => query.take === 100)).toBe(true);
    expect(gradeFindMany.mock.calls.every(([query]) => query.take <= 100)).toBe(
      true,
    );
  });
});

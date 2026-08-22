import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { exhaustIdCursorPages } from './grades-complete-read.helper';

export async function loadStudentStatsInputs(
  prisma: PrismaService,
  where: Prisma.gradesWhereInput,
) {
  return Promise.all([
    prisma.grades.count({ where }),
    prisma.grades.count({ where: { ...where, percentage: { gte: 50 } } }),
    prisma.grades.aggregate({ where, _avg: { percentage: true } }),
    // This cap defines an explicitly recent trend window and latest-five list;
    // no caller reads it as the student's complete subject history.
    prisma.grades.findMany({
      where,
      select: {
        subject_id: true,
        percentage: true,
        marks_obtained: true,
        max_marks: true,
        letter_grade: true,
        entered_at: true,
        subjects: { select: { name: true, code: true } },
        assessments: {
          select: {
            id: true,
            name: true,
            due_date: true,
            courses: { select: { course_name: true } },
          },
        },
      },
      orderBy: { entered_at: 'desc' },
      take: 1000,
    }),
    // INV-TRUTH-004: per-subject averages/counts claim the complete history, so
    // they consume every id-keyset page rather than the recent-window sample.
    exhaustIdCursorPages(
      (page) =>
        prisma.grades.findMany({
          // prisma-scan-allow-unbounded: page always supplies take:500 + id cursor.
          where,
          select: {
            id: true,
            subject_id: true,
            percentage: true,
            marks_obtained: true,
            max_marks: true,
            subjects: { select: { name: true, code: true } },
          },
          ...page,
        }),
      // R121-20 / INV-TRUTH-006: the eager subject row consumes the ceiling.
      (row) => Number(Boolean(row.subjects)),
    ),
  ]);
}

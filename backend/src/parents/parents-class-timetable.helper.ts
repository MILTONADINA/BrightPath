import { PayloadTooLargeException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export const PARENT_CLASS_TEACHER_PAIR_LIMIT = 1000;

export interface ClassTeacherSubjectPair {
  teacher_id: string | null;
  subject_id: string;
  subjects: { name: string | null } | null;
}

type PairRow = {
  teacher_id: string | null;
  subject_id: string;
  subject_name: string | null;
  subjects?: { name: string | null } | null;
};

/**
 * Collapse historical timetable periods inside PostgreSQL and materialize at
 * most one bounded page of distinct teacher/subject pairs.
 */
export async function findBoundedClassTeacherSubjects(
  prisma: PrismaService,
  tenantId: string,
  classSectionId: string,
): Promise<ClassTeacherSubjectPair[]> {
  const rows = await prisma.$queryRaw<PairRow[]>(Prisma.sql`
    SELECT entry.teacher_id,
           entry.subject_id,
           MIN(subject.name) AS subject_name
    FROM public.timetable_entries AS entry
    JOIN public.subjects AS subject
      ON subject.id = entry.subject_id
     AND subject.tenant_id = entry.tenant_id
    JOIN public.staff AS teacher
      ON teacher.id = entry.teacher_id
     AND teacher.tenant_id = entry.tenant_id
     AND teacher.deleted_at IS NULL
    WHERE entry.tenant_id = ${tenantId}::uuid
      AND entry.class_section_id = ${classSectionId}::uuid
    GROUP BY entry.teacher_id, entry.subject_id
    ORDER BY entry.teacher_id, entry.subject_id
    LIMIT ${PARENT_CLASS_TEACHER_PAIR_LIMIT + 1}
  `);
  if (rows.length > PARENT_CLASS_TEACHER_PAIR_LIMIT) {
    throw new PayloadTooLargeException(
      `Class teacher list exceeded the ${PARENT_CLASS_TEACHER_PAIR_LIMIT}-pair ceiling`,
    );
  }
  return rows.map((row) => ({
    teacher_id: row.teacher_id,
    subject_id: row.subject_id,
    subjects: { name: row.subject_name ?? row.subjects?.name ?? null },
  }));
}

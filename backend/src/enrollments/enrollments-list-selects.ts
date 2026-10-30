import type { Prisma } from '@prisma/client';

/** Projections shared by the enrollment list routes. */
export const STUDENT_REF_SELECT = {
  id: true,
  first_name: true,
  last_name: true,
  admission_number: true,
} satisfies Prisma.studentsSelect;

export const CLASS_SECTION_REF_SELECT = {
  id: true,
  name: true,
  grade_levels: { select: { id: true, name: true } },
} satisfies Prisma.class_sectionsSelect;

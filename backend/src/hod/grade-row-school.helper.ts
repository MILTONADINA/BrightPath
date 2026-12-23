import type { Prisma } from '@prisma/client';

/**
 * Feature 30 FR-073: a mark belongs to its own school, never to the school its
 * subject's department is in today. The school is the row's
 * `organization_id`; where a writer left it unset, the school of its class. A
 * row with neither belongs to no school and is read by none.
 */
export function gradeAtSchools(
  schools: readonly string[],
): Prisma.gradesWhereInput {
  const at = { organization_id: { in: [...schools] } };
  return {
    OR: [
      at,
      {
        organization_id: null,
        class_sections: { is: { OR: [{ classes: at }, { programs: at }] } },
      },
    ],
  };
}

/** The same rule for an assessment (`class_section_id` names a class). */
export function assessmentAtSchools(
  schools: readonly string[],
): Prisma.assessmentsWhereInput {
  const at = { organization_id: { in: [...schools] } };
  return { OR: [at, { organization_id: null, classes: at }] };
}

/** The school of a grade read with its class; undefined when it has none. */
export function schoolOfGrade(row: {
  organization_id?: string | null;
  class_sections?: {
    classes?: { organization_id?: string | null } | null;
    programs?: { organization_id?: string | null } | null;
  } | null;
}): string | undefined {
  return (
    row.organization_id ??
    row.class_sections?.classes?.organization_id ??
    row.class_sections?.programs?.organization_id ??
    undefined
  );
}

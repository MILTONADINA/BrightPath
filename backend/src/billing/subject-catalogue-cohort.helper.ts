import type { Prisma } from '@prisma/client';
import { beforeAppend, refusals } from './subject-catalogue.helper';

/** STRUCT-SUBJ-007: the one series a record belongs to. Null is school-wide. */
export interface Cohort {
  grade_level_id: string | null;
  program_id: string | null;
}

export const cohortOf = (row: {
  grade_level_id?: string | null;
  program_id?: string | null;
}): Cohort => ({
  grade_level_id: row.grade_level_id ?? null,
  program_id: row.program_id ?? null,
});

/** Exactly one cohort, and an active record of this school. */
export async function checkCohort(
  tx: Prisma.TransactionClient,
  tenantId: string,
  organizationId: string,
  cohort: Cohort,
): Promise<void> {
  const { grade_level_id: grade, program_id: program } = cohort;
  if (!grade === !program) beforeAppend(refusals.cohortRequired());
  const where = {
    tenant_id: tenantId,
    organization_id: organizationId,
    is_active: true,
  };
  const found = grade
    ? await tx.grade_levels.findFirst({
        where: { ...where, id: grade },
        select: { id: true },
      })
    : await tx.programs.findFirst({
        where: { ...where, id: program as string },
        select: { id: true },
      });
  if (!found) beforeAppend(refusals.cohortUnknown());
}

const PAGE = 100;

/** STRUCT-SUBJ-011: one page of a school's grade levels or programmes. */
export async function cohortChoices(
  prisma: Pick<Prisma.TransactionClient, 'grade_levels' | 'programs'>,
  tenantId: string,
  organizationId: string,
  kind: 'grade_level' | 'program',
  after?: string,
) {
  const args = {
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      is_active: true,
      ...(after ? { id: { gt: after } } : {}),
    },
    orderBy: { id: 'asc' as const },
    take: PAGE + 1,
  };
  const rows =
    kind === 'grade_level'
      ? await prisma.grade_levels.findMany({
          ...args,
          select: { id: true, name: true },
        })
      : (
          await prisma.programs.findMany({
            ...args,
            select: { id: true, program_name: true },
          })
        ).map((row) => ({ id: row.id, name: row.program_name }));
  const choices = rows.slice(0, PAGE);
  return {
    choices,
    choicesNextCursor: rows.length > PAGE ? choices[PAGE - 1].id : null,
  };
}

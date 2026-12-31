/**
 * Feature 31 FR-005.b (ledger BM-198, PROVISIONAL): what a cohort answer says
 * about its class. Read from the derived rows; nothing is stored on the version.
 */
import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import type { CohortView } from './academic-cohort-version.helper';

export const CLASS_DERIVATIONS = [
  'DERIVED',
  'SKIPPED_NO_ACTIVE_GRADE_LEVEL',
  'NONE',
] as const;

export type CohortAnswer = CohortView & {
  class_derivation: (typeof CLASS_DERIVATIONS)[number];
};

/**
 * What a read can tell: whether the class keyed to this version's cohort and
 * academic year exists. Why none exists is not stored, so no cause is named.
 */
export async function withClassDerivation(
  db: PrismaService | Prisma.TransactionClient,
  tenantId: string,
  organizationId: string,
  views: CohortView[],
): Promise<CohortAnswer[]> {
  if (views.length === 0) return [];
  const school = { tenant_id: tenantId, organization_id: organizationId };
  const periods = await db.academic_calendar_versions.findMany({
    where: {
      ...school,
      id: { in: views.map((view) => view.calendar_version_id) },
    },
    select: { id: true, academic_year_id: true },
    take: views.length,
  });
  const keys = [...new Set(views.map((view) => view.cohort_key))];
  const years = [...new Set(periods.map((period) => period.academic_year_id))];
  // At most one derived class per cohort identity and academic year.
  const classes = await db.classes.findMany({
    where: {
      ...school,
      source_cohort_key: { in: keys },
      academic_year_id: { in: years },
    },
    select: { source_cohort_key: true, academic_year_id: true },
    take: keys.length * Math.max(years.length, 1),
  });
  return views.map((view) => {
    const year = periods.find(
      (period) => period.id === view.calendar_version_id,
    )?.academic_year_id;
    const derived = classes.some(
      (row) =>
        row.source_cohort_key === view.cohort_key &&
        row.academic_year_id === year,
    );
    return { ...view, class_derivation: derived ? 'DERIVED' : 'NONE' };
  });
}

/**
 * The answer to a publication (or its replay): one that left no class is one
 * that skipped it, since every other derivation failure fails the publication.
 */
export async function publicationAnswer(
  db: PrismaService,
  tenantId: string,
  organizationId: string,
  view: CohortView,
): Promise<CohortAnswer> {
  const [answer] = await withClassDerivation(db, tenantId, organizationId, [
    view,
  ]);
  return answer.class_derivation === 'NONE'
    ? { ...answer, class_derivation: 'SKIPPED_NO_ACTIVE_GRADE_LEVEL' }
    : answer;
}

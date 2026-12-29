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
] as const;

/** null on a superseded version: the class carries the current version. */
export type CohortAnswer = CohortView & {
  class_derivation: (typeof CLASS_DERIVATIONS)[number] | null;
};

export async function withClassDerivation(
  db: PrismaService | Prisma.TransactionClient,
  tenantId: string,
  organizationId: string,
  views: CohortView[],
): Promise<CohortAnswer[]> {
  const current = views.filter((view) => view.status === 'published');
  if (current.length === 0)
    return views.map((view) => ({ ...view, class_derivation: null }));
  const school = { tenant_id: tenantId, organization_id: organizationId };
  const periods = await db.academic_calendar_versions.findMany({
    where: {
      ...school,
      id: { in: current.map((view) => view.calendar_version_id) },
    },
    select: { id: true, academic_year_id: true },
    take: current.length,
  });
  // One active derived class per cohort identity: other years are retired.
  const classes = await db.classes.findMany({
    where: {
      ...school,
      source_cohort_key: { in: current.map((view) => view.cohort_key) },
      is_active: true,
    },
    select: {
      source_cohort_key: true,
      academic_year_id: true,
      name: true,
      capacity: true,
      grade_levels: { select: { code: true } },
    },
    take: current.length,
  });
  const reflects = (view: CohortView): boolean => {
    const year = periods.find(
      (period) => period.id === view.calendar_version_id,
    )?.academic_year_id;
    return classes.some(
      (row) =>
        row.source_cohort_key === view.cohort_key &&
        row.academic_year_id === year &&
        row.name === view.name &&
        row.capacity === view.capacity &&
        row.grade_levels.code === view.level_code,
    );
  };
  return views.map((view) => ({
    ...view,
    class_derivation:
      view.status !== 'published'
        ? null
        : reflects(view)
          ? 'DERIVED'
          : 'SKIPPED_NO_ACTIVE_GRADE_LEVEL',
  }));
}

export async function withOneClassDerivation(
  db: PrismaService,
  tenantId: string,
  organizationId: string,
  view: CohortView,
): Promise<CohortAnswer> {
  const [answer] = await withClassDerivation(db, tenantId, organizationId, [
    view,
  ]);
  return answer;
}

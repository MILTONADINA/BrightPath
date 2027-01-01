import type { Prisma } from '@prisma/client';
import {
  createdAtCursorArgs,
  type CreatedAtCursor,
} from '../common/keyset-pagination.helper';
import { assertMaterializationWithinLimit } from '../common/materialization-limit.helper';
import {
  resolveTenantTimezone,
  tenantCalendarDate,
} from '../common/tenant-timezone.util';

const PAGE_SIZE = 200;

/** The cohort a learner or a class section belongs to. Either may be unknown. */
export interface LearnerCohort {
  gradeLevelId?: string | null;
  programId?: string | null;
}

export type DesignationReader = Pick<
  Prisma.TransactionClient,
  'subject_catalogue_versions' | 'tenants'
>;

interface Published {
  id: string;
  subject_code: string;
  is_core: boolean;
  version_no: number;
  grade_level_id?: string | null;
  program_id?: string | null;
  effective_from?: Date | null;
}

/** Programme governs, then grade level, then the school-wide record. */
function rankFor(row: Published, cohort: LearnerCohort): number {
  if (row.program_id) return row.program_id === cohort.programId ? 3 : 0;
  if (row.grade_level_id)
    return row.grade_level_id === cohort.gradeLevelId ? 2 : 0;
  return 1;
}

/**
 * STRUCT-SUBJ-008: code to is_core of the record in force on the school date
 * for this cohort. `cohortRecords` says whether the school has published any
 * record for some cohort, so a caller with an unknown cohort can refuse.
 */
export async function loadDesignations(
  db: DesignationReader,
  tenantId: string,
  organizationId: string,
  cohort: LearnerCohort,
  now: Date = new Date(),
): Promise<{ designations: Map<string, boolean>; cohortRecords: boolean }> {
  const won = new Map<string, { rank: number; row: Published }>();
  let cohortRecords = false;
  let today: string | undefined;
  let seen = 0;
  let cursor: CreatedAtCursor | null = null;
  for (;;) {
    const page: Published[] = await db.subject_catalogue_versions.findMany({
      where: { tenant_id: tenantId, organization_id: organizationId },
      select: {
        id: true,
        subject_code: true,
        is_core: true,
        version_no: true,
        grade_level_id: true,
        program_id: true,
        effective_from: true,
      },
      ...createdAtCursorArgs(cursor),
      orderBy: [{ version_no: 'desc' }, { id: 'asc' }],
      take: PAGE_SIZE,
    });
    assertMaterializationWithinLimit(
      seen,
      page.length,
      'published subject catalogue',
    );
    seen += page.length;
    for (const row of page) {
      if (row.grade_level_id || row.program_id) cohortRecords = true;
      const rank = rankFor(row, cohort);
      if (rank === 0) continue;
      if (row.effective_from) {
        today ??= tenantCalendarDate(
          await resolveTenantTimezone(db, tenantId),
          now,
        );
        if (row.effective_from.toISOString().slice(0, 10) > today) continue;
      }
      const held = won.get(row.subject_code);
      if (
        !held ||
        rank > held.rank ||
        (rank === held.rank && row.version_no > held.row.version_no)
      )
        won.set(row.subject_code, { rank, row });
    }
    if (page.length < PAGE_SIZE) break;
    cursor = { id: page[page.length - 1].id };
  }
  return {
    designations: new Map(
      [...won].map(([code, { row }]) => [code, row.is_core]),
    ),
    cohortRecords,
  };
}

/** Core or optional per grade level. */
export async function designationByGrade(
  db: DesignationReader,
  tenantId: string,
  organizationId: string,
  gradeLevelIds: Array<string | undefined>,
) {
  const grades = new Map<string, Map<string, boolean>>();
  for (const gradeLevelId of new Set(gradeLevelIds)) {
    if (!gradeLevelId) continue;
    const read = await loadDesignations(db, tenantId, organizationId, {
      gradeLevelId,
    });
    grades.set(gradeLevelId, read.designations);
  }
  /** Spread into a row: no key at all where nothing is published. */
  return (gradeLevelId: string | undefined, code: string) => {
    const isCore = grades.get(gradeLevelId ?? '')?.get(code);
    return isCore === undefined ? {} : { is_core: isCore };
  };
}

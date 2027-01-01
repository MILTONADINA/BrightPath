import {
  createdAtCursorArgs,
  type CreatedAtCursor,
} from '../common/keyset-pagination.helper';
import { assertMaterializationWithinLimit } from '../common/materialization-limit.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  loadDesignations,
  type LearnerCohort,
} from './subject-designation-read.helper';

const PAGE_SIZE = 200;

/**
 * Complete core-subject list for one cohort of a school (STRUCT-SUBJ-003/008):
 * the record in force of each code governs; a code the school has published
 * nothing for keeps the tenant catalog's.
 */
export async function loadAllCoreSubjectCodes(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
  cohort: LearnerCohort = {},
  now: Date = new Date(),
): Promise<Array<{ subject_code: string }>> {
  const { designations: governed } = await loadDesignations(
    prisma,
    tenantId,
    organizationId,
    cohort,
    now,
  );
  const catalog = await loadCatalogCores(prisma, tenantId);
  const core = new Set(
    catalog
      .filter((code) => !governed.has(code))
      .concat(
        [...governed].filter(([, isCore]) => isCore).map(([code]) => code),
      ),
  );
  const retired = await retiredCodes(prisma, tenantId, [...core]);
  return [...core]
    .filter((code) => !retired.has(code))
    .map((subject_code) => ({ subject_code }));
}

/** A retired subject stays in old records and is given to nobody new. */
async function retiredCodes(
  prisma: PrismaService,
  tenantId: string,
  codes: string[],
): Promise<Set<string>> {
  if (codes.length === 0) return new Set();
  const rows = await prisma.subjects.findMany({
    where: { tenant_id: tenantId, code: { in: codes }, is_active: false },
    select: { code: true },
    take: codes.length,
  });
  return new Set(rows.map((row) => row.code));
}

async function loadCatalogCores(
  prisma: PrismaService,
  tenantId: string,
): Promise<string[]> {
  const subjects: Array<{ id: string; subject_code: string }> = [];
  let cursor: CreatedAtCursor | null = null;
  for (;;) {
    const page: Array<{ id: string; subject_code: string }> =
      await prisma.subject_catalog.findMany({
        // INV-TRUTH-004: auto-enrollment is a whole-catalog mutation; a fixed
        // page followed by the `already` filter silently skipped later cores.
        where: { tenant_id: tenantId, is_core: true },
        select: { id: true, subject_code: true },
        ...createdAtCursorArgs(cursor),
        orderBy: { id: 'asc' },
        take: PAGE_SIZE,
      });
    assertMaterializationWithinLimit(
      subjects.length,
      page.length,
      'core-subject catalogue',
    );
    subjects.push(...page);
    if (page.length < PAGE_SIZE) {
      return subjects.map(({ subject_code }) => subject_code);
    }
    cursor = { id: page[page.length - 1].id };
  }
}

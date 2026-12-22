import {
  createdAtCursorArgs,
  type CreatedAtCursor,
} from '../common/keyset-pagination.helper';
import { assertMaterializationWithinLimit } from '../common/materialization-limit.helper';
import { PrismaService } from '../prisma/prisma.service';

const PAGE_SIZE = 200;

/**
 * Complete core-subject list for one school's auto-enrollment mutation
 * (STRUCT-SUBJ-003): the highest published designation of each code governs;
 * a code the school has published nothing for keeps the tenant catalog's.
 */
export async function loadAllCoreSubjectCodes(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
): Promise<Array<{ subject_code: string }>> {
  const governed = await governedDesignations(prisma, tenantId, organizationId);
  const catalog = await loadCatalogCores(prisma, tenantId);
  const core = new Set(
    catalog
      .filter((code) => !governed.has(code))
      .concat(
        [...governed].filter(([, isCore]) => isCore).map(([code]) => code),
      ),
  );
  return [...core].map((subject_code) => ({ subject_code }));
}

/** Code to is_core of the highest published version for this school. */
async function governedDesignations(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
): Promise<Map<string, boolean>> {
  const latest = new Map<string, boolean>();
  let seen = 0;
  let cursor: CreatedAtCursor | null = null;
  for (;;) {
    const page: Array<{ id: string; subject_code: string; is_core: boolean }> =
      await prisma.subject_catalogue_versions.findMany({
        where: { tenant_id: tenantId, organization_id: organizationId },
        select: { id: true, subject_code: true, is_core: true },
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
      if (!latest.has(row.subject_code)) {
        latest.set(row.subject_code, row.is_core);
      }
    }
    if (page.length < PAGE_SIZE) return latest;
    cursor = { id: page[page.length - 1].id };
  }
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

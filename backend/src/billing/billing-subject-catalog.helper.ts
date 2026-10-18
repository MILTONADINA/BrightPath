import {
  createdAtCursorArgs,
  type CreatedAtCursor,
} from '../common/keyset-pagination.helper';
import { assertMaterializationWithinLimit } from '../common/materialization-limit.helper';
import { PrismaService } from '../prisma/prisma.service';

const PAGE_SIZE = 200;

/** Complete tenant core-subject catalog for the auto-enrollment mutation. */
export async function loadAllCoreSubjectCodes(
  prisma: PrismaService,
  tenantId: string,
): Promise<Array<{ subject_code: string }>> {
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
      return subjects.map(({ subject_code }) => ({ subject_code }));
    }
    cursor = { id: page[page.length - 1].id };
  }
}

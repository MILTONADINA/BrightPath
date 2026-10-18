import { Prisma } from '@prisma/client';
import {
  createdAtCursorArgs,
  type CreatedAtCursor,
} from '../common/keyset-pagination.helper';
import { assertMaterializationWithinLimit } from '../common/materialization-limit.helper';
import { PrismaService } from '../prisma/prisma.service';

const COURSE_MATERIAL_PAGE_SIZE = 1000;
const MATERIAL_PROGRESS_PAGE_SIZE = 1000;
const MATERIAL_ID_BATCH_SIZE = 500;

type MaterialProgressRow = Prisma.material_progressGetPayload<object>;

/** Complete material-id scope for a course before it narrows another read. */
export async function loadCompleteCourseMaterialIds(
  prisma: PrismaService,
  tenantId: string,
  courseId: string | undefined,
  organizationId: string,
): Promise<string[]> {
  const ids: string[] = [];
  let cursor: CreatedAtCursor | null = null;
  for (;;) {
    const page: Array<{ id: string }> = await prisma.course_materials.findMany({
      // prisma-scan-allow-unbounded: take:1000 and the id cursor below are
      // exhausted; INV-TRUTH-004 forbids treating the first page as total.
      where: {
        tenant_id: tenantId,
        organization_id: organizationId,
        ...(courseId ? { course_id: courseId } : {}),
      },
      select: { id: true },
      orderBy: { id: 'asc' },
      take: COURSE_MATERIAL_PAGE_SIZE,
      ...createdAtCursorArgs(cursor),
    });
    assertMaterializationWithinLimit(
      ids.length,
      page.length,
      'course material scope',
    );
    ids.push(...page.map((material) => material.id));
    if (page.length < COURSE_MATERIAL_PAGE_SIZE) return ids;
    cursor = { id: page[page.length - 1].id };
  }
}

/** Complete student progress in stable display order before course filtering. */
export async function loadCompleteStudentProgress(
  prisma: PrismaService,
  tenantId: string,
  studentId: string,
  materialIds?: string[],
): Promise<MaterialProgressRow[]> {
  const complete: MaterialProgressRow[] = [];
  const materialBatches: Array<string[] | undefined> = materialIds
    ? Array.from(
        { length: Math.ceil(materialIds.length / MATERIAL_ID_BATCH_SIZE) },
        (_, index) =>
          materialIds.slice(
            index * MATERIAL_ID_BATCH_SIZE,
            (index + 1) * MATERIAL_ID_BATCH_SIZE,
          ),
      )
    : [undefined];

  for (const materialBatch of materialBatches) {
    let cursor: CreatedAtCursor | null = null;
    for (;;) {
      const page: MaterialProgressRow[] =
        await prisma.material_progress.findMany({
          // prisma-scan-allow-unbounded: take:1000 and the unique-id cursor are
          // exhausted; INV-TRUTH-004 requires a short page before completeness.
          where: {
            tenant_id: tenantId,
            student_id: studentId,
            ...(materialBatch ? { material_id: { in: materialBatch } } : {}),
          },
          orderBy: [{ last_accessed_at: 'desc' }, { id: 'desc' }],
          take: MATERIAL_PROGRESS_PAGE_SIZE,
          ...createdAtCursorArgs(cursor),
        });
      assertMaterializationWithinLimit(
        complete.length,
        page.length,
        'student material-progress history',
      );
      complete.push(...page);
      if (page.length < MATERIAL_PROGRESS_PAGE_SIZE) break;
      cursor = { id: page[page.length - 1].id };
    }
  }

  // Multiple bounded IN batches must still produce the same global order as
  // the former single query (PostgreSQL DESC places nulls first).
  return complete.sort((left, right) => {
    if (left.last_accessed_at === null) {
      return right.last_accessed_at === null
        ? right.id.localeCompare(left.id)
        : -1;
    }
    if (right.last_accessed_at === null) return 1;
    const byAccess =
      right.last_accessed_at.getTime() - left.last_accessed_at.getTime();
    return byAccess || right.id.localeCompare(left.id);
  });
}

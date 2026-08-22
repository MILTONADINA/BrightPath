import { Prisma } from '@prisma/client';
import {
  createdAtCursorArgs,
  type CreatedAtCursor,
} from '../common/keyset-pagination.helper';
import {
  assertMaterializationWithinLimit,
  materializedPageWeight,
} from '../common/materialization-limit.helper';
import { PrismaService } from '../prisma/prisma.service';

const PAGE_SIZE = 200;

type ProgressUnit = Prisma.competency_unitsGetPayload<{
  include: {
    competency_assessments: true;
    _count: { select: { competency_assessments: true } };
  };
}>;

/** Complete final-unit set with student-specific assessment state per unit. */
export async function loadCompleteCompetencyProgressUnits(
  prisma: PrismaService,
  tenantId: string,
  studentId: string,
  programId?: string,
): Promise<ProgressUnit[]> {
  const complete: ProgressUnit[] = [];
  let materializedRows = 0;
  let cursor: CreatedAtCursor | null = null;
  for (;;) {
    const page: ProgressUnit[] = await prisma.competency_units.findMany({
      // prisma-scan-allow-unbounded: this query receives take:200 plus a stable
      // cursor below; INV-TRUTH-004 requires exhausting every final-unit page.
      where: {
        tenant_id: tenantId,
        ...(programId && { program_id: programId }),
      },
      include: {
        // INV-TRUTH-004: qualify assessments inside each final unit instead of
        // filtering a separate take:500 sample after it has been truncated.
        competency_assessments: {
          where: { tenant_id: tenantId, student_id: studentId },
          orderBy: [
            { assessment_date: 'desc' },
            { created_at: 'desc' },
            { id: 'desc' },
          ],
          take: 1,
        },
        _count: {
          select: {
            competency_assessments: {
              where: { tenant_id: tenantId, student_id: studentId },
            },
          },
        },
      },
      ...createdAtCursorArgs(cursor),
      orderBy: { id: 'asc' },
      take: PAGE_SIZE,
    });
    const incomingRows = materializedPageWeight(
      page,
      (row) => row.competency_assessments.length,
    );
    assertMaterializationWithinLimit(
      materializedRows,
      incomingRows,
      'TVET competency-progress units',
    );
    materializedRows += incomingRows;
    complete.push(...page);
    if (page.length < PAGE_SIZE) return complete;
    cursor = { id: page[page.length - 1].id };
  }
}

import {
  LEARNER_GRADE_AUDIENCES,
  learnerPublishedGradeKeys,
  legacyGradeKey,
} from '../academic-publication/learner-grade-publication.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  type GdprMaterializationBudget,
  readCompleteGdprRows,
} from './gdpr-complete-read.helper';
import {
  type GdprExportRestriction,
  UNPUBLISHED_GRADES_RESTRICTION,
} from './gdpr-export-withheld.helper';

/**
 * The subject's grade rows for the access export (CTO decision, deny by
 * default; LB-08 open). In the self-service export (`POST
 * /gdpr/me/data-export`, no staff actor) a legacy row stays only when its
 * (assessment, learner) is published to a learner/guardian audience through
 * academic-publication; `verified_at` / `is_published` never admit, and the
 * restriction receipt is always returned (no existence oracle). The staff
 * export through the school (`POST /gdpr/data-export`) is unchanged. Every row
 * is still read to the end (INV-TRUTH-004).
 */
export async function readExportableGrades(
  prisma: PrismaService,
  tenantId: string,
  studentIds: string[],
  budget: GdprMaterializationBudget,
  selfService: boolean,
  audiences: readonly string[] = LEARNER_GRADE_AUDIENCES,
): Promise<{
  grades: Awaited<ReturnType<PrismaService['grades']['findMany']>>;
  restriction: GdprExportRestriction | null;
}> {
  const rows = await readCompleteGdprRows(
    (page) =>
      prisma.grades.findMany({
        // prisma-scan-allow-unbounded: INV-TRUTH-004 helper supplies take + id cursor.
        where: {
          deleted_at: null,
          student_id: { in: studentIds },
          tenant_id: tenantId,
        },
        ...page,
      }),
    budget,
  );
  if (!selfService) return { grades: rows, restriction: null };
  const published = await learnerPublishedGradeKeys(
    prisma,
    tenantId,
    rows,
    audiences,
  );
  return {
    grades: rows.filter((row) => published.has(legacyGradeKey(row))),
    restriction: UNPUBLISHED_GRADES_RESTRICTION,
  };
}

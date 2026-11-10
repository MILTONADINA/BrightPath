import { PrismaService } from '../prisma/prisma.service';
import type { AcademicActor } from './academic-publication-actor.helper';
import { COHORT_READ_CAP } from './grade-target.helper';
import { toGradeVersionView } from './grade-version-view.helper';

/**
 * The versions one cohort-wide intent appended (submit, bulk draft), so a
 * replay returns exactly the original outcome. Bounded by the cohort cap.
 */
export async function loadIntentVersionViews(
  prisma: PrismaService,
  actor: AcademicActor,
  assessmentId: string,
  intentId: string,
) {
  const rows = await prisma.grade_versions.findMany({
    where: {
      tenant_id: actor.tenantId,
      organization_id: actor.organizationId,
      assessment_id: assessmentId,
      intent_id: intentId,
      acted_by: actor.actorId,
    },
    orderBy: [{ learner_id: 'asc' }, { version: 'asc' }],
    take: COHORT_READ_CAP,
  });
  return {
    assessment_id: assessmentId,
    versions: rows.map(toGradeVersionView),
  };
}

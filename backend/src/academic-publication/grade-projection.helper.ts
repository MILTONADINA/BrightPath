import { Prisma } from '@prisma/client';
import type { AcademicActor } from './academic-publication-actor.helper';
import {
  versionScope,
  type GradeVersionRow,
} from './grade-version-store.helper';

type Db = Prisma.TransactionClient;

/**
 * The single CURRENT projection of one learner's assessment grade (FR-010,
 * FR-011, BP-BLUEPRINT-0181). Each publication, correction-publication or
 * withdrawal advances `projection_version` in the same transaction, so a
 * cached reader holding an older projection version is fenced: it must catch
 * up before it may show a value again.
 */
export async function advanceGradeProjection(
  tx: Db,
  actor: AcademicActor,
  version: GradeVersionRow,
  input: { state: 'PUBLISHED' | 'WITHDRAWN'; publicationId: string | null },
): Promise<number> {
  const row = await tx.grade_current_projections.upsert({
    where: {
      grade_current_projection_key: {
        tenant_id: actor.tenantId,
        organization_id: actor.organizationId,
        assessment_id: version.assessment_id,
        learner_id: version.learner_id,
      },
    },
    create: {
      ...versionScope(actor),
      assessment_id: version.assessment_id,
      learner_id: version.learner_id,
      state: input.state,
      current_version_id: version.id,
      current_publication_id: input.publicationId,
      projection_version: 1,
    },
    update: {
      state: input.state,
      current_version_id: version.id,
      current_publication_id: input.publicationId,
      projection_version: { increment: 1 },
      updated_at: new Date(),
    },
    select: { projection_version: true },
  });
  return row.projection_version;
}

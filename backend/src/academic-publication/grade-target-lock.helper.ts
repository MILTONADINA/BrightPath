import type { Prisma } from '@prisma/client';
import { lockSchoolRow } from '../academic/academic-structure.helper';
import { DomainException, ErrorCode } from '../common/errors';
import type { AcademicActor } from './academic-publication-actor.helper';
import {
  loadScopedAssessment,
  type GradeAssessmentTarget,
} from './grade-target.helper';

/** INV-CONC-001: share supersede's school lock through the grade commit. */
export async function lockCurrentGradeTarget(
  tx: Prisma.TransactionClient,
  actor: AcademicActor,
  captured: GradeAssessmentTarget,
): Promise<GradeAssessmentTarget> {
  if (captured.definitionVersion === undefined) return captured;
  // Locking the append-only definition itself needs unavailable UPDATE rights
  // and would not serialize version inserts. Supersede locks this school row.
  await lockSchoolRow(tx, actor.tenantId, actor.organizationId, {
    tenantWide: false,
    organizationIds: [actor.organizationId],
  });
  const current = await loadScopedAssessment(tx, actor, captured.id);
  if (current.definitionVersion !== captured.definitionVersion) {
    throw new DomainException(
      ErrorCode.GRADE_SCALE_CHANGED,
      'The assessment definition changed since you loaded it',
    );
  }
  return current;
}

import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { requireAssessmentSoftDeleteSchema } from './assessment-soft-delete.proxy';
import { assertMaxMarksNotBelowGrades } from './assessment-max-marks-guard';
import {
  updateUnreleasedAssessment,
  type AuthorizedAssessmentScope,
} from './assessment-edit-cas';
import {
  findDuplicateAssessment,
  lockAssessmentNaturalKey,
} from './assessment-tenant-guard';
import { maxMarksPatch } from './assessment-max-marks.helper';

export interface AssessmentNaturalKeyPatch {
  name?: string;
  subject_id?: string | null;
  class_section_id?: string | null;
  term_id?: string | null;
}

/**
 * Serialize every assessment edit against both grade writes and CREATE's
 * natural-key claim. Grade writers take this same parent-row lock and repeat
 * their range decision inside their transaction, so correctness holds on the
 * applied schema without depending on a pending database trigger.
 */
export async function updateAssessmentWithGradeFloor(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  currentMaxMarks: number | null,
  newMaxMarks: number | null | undefined,
  data: Prisma.assessmentsUncheckedUpdateManyInput,
  authorizedScope?: AuthorizedAssessmentScope,
  naturalKeyPatch: AssessmentNaturalKeyPatch = {},
  expectedStatus?: string | null,
) {
  return requireAssessmentSoftDeleteSchema(() =>
    prisma.$transaction(async (tx) => {
      const [locked] = await tx.$queryRaw<
        Array<{
          id: string;
          name: string;
          subject_id: string | null;
          class_section_id: string | null;
          term_id: string | null;
          max_marks_exact: Prisma.Decimal;
        }>
      >(Prisma.sql`
      SELECT id, name, subject_id, class_section_id, term_id, max_marks_exact
      FROM public.assessments
      WHERE id = ${id}::uuid
        AND tenant_id = ${tenantId}::uuid
        AND deleted_at IS NULL
      FOR UPDATE
    `);
      if (!locked) {
        throw new ConflictException(
          'Assessment changed or was deleted concurrently; reload and retry',
        );
      }

      const naturalKeyChanges = Object.values(naturalKeyPatch).some(
        (value) => value !== undefined,
      );
      if (naturalKeyChanges) {
        const targetKey = {
          tenantId,
          name: naturalKeyPatch.name ?? locked.name ?? '',
          subject_id:
            naturalKeyPatch.subject_id === undefined
              ? (locked.subject_id ?? authorizedScope?.subject_id ?? null)
              : naturalKeyPatch.subject_id,
          class_section_id:
            naturalKeyPatch.class_section_id === undefined
              ? (locked.class_section_id ??
                authorizedScope?.class_section_id ??
                null)
              : naturalKeyPatch.class_section_id,
          term_id:
            naturalKeyPatch.term_id === undefined
              ? (locked.term_id ?? null)
              : naturalKeyPatch.term_id,
          excludeId: id,
        };
        await lockAssessmentNaturalKey(tx, targetKey);
        const duplicate = await findDuplicateAssessment(tx, targetKey);
        if (duplicate && duplicate.id !== id) {
          throw new ConflictException(
            'Another assessment already uses this name, class, subject, and term',
          );
        }
      }

      const authoritativeMax = Number(locked.max_marks_exact);
      const comparisonMax = Number.isFinite(authoritativeMax)
        ? authoritativeMax
        : currentMaxMarks;
      if (
        newMaxMarks != null &&
        comparisonMax != null &&
        newMaxMarks < comparisonMax
      ) {
        await assertMaxMarksNotBelowGrades(tx, id, tenantId, newMaxMarks);
      }
      return updateUnreleasedAssessment(
        tx,
        id,
        tenantId,
        { ...data, ...maxMarksPatch(newMaxMarks) },
        authorizedScope,
        expectedStatus,
      );
    }),
  );
}

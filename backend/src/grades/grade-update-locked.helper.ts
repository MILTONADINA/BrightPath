import { Prisma } from '@prisma/client';
import { ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { logGradeMutation } from './grade-audit.helper';
import { assertGradeMutated } from './grade-lock.helper';
import { assertAssessmentsAcceptGradeWrites } from './grades-assessment-write-lock.helper';
import { buildGradeUpdateData } from './grades-update-data.helper';
import { UpdateGradeDto } from './dto/update-grade.dto';

/**
 * Draft save compare-and-set (BP-GRADE-DRAFT-001, FR-004). The editor's base
 * version is the grade's updated_at as last read. A save against a stale base is
 * refused with a typed 409 and writes nothing, so the stored value and the
 * editor's intended value both survive for a reviewed retry. Runs inside the
 * serializable transaction, so a concurrent change aborts rather than overwrites.
 */
async function assertBaseVersionCurrent(
  tx: Prisma.TransactionClient,
  args: { id: string; tenantId: string; baseUpdatedAt?: Date },
): Promise<void> {
  const current = await tx.grades.findFirst({
    where: { id: args.id, tenant_id: args.tenantId, deleted_at: null },
    select: { updated_at: true },
  });
  if (
    current &&
    args.baseUpdatedAt !== undefined &&
    current.updated_at.getTime() === args.baseUpdatedAt.getTime()
  ) {
    return;
  }
  throw new ConflictException({
    code: 'GRADE.STALE_BASE_VERSION',
    message:
      'This grade changed after you opened it. Your entry was not saved; reload to see the current value.',
    current_version: current?.updated_at.toISOString() ?? null,
  });
}

/** The client's base version (ISO date-time) as a Date, or undefined when none was sent. */
export function parseBaseVersion(
  baseVersion: string | undefined,
): Date | undefined {
  return baseVersion === undefined ? undefined : new Date(baseVersion);
}

export async function updateGradeWithAssessmentLock(
  prisma: PrismaService,
  args: {
    id: string;
    tenantId: string;
    assessmentId: string;
    data: Prisma.gradesUpdateManyMutationInput;
    /** The updated_at the editor read (base version); compared in the tx. */
    baseUpdatedAt?: Date;
  },
): Promise<void> {
  await prisma.$transaction(
    async (tx) => {
      if (args.baseUpdatedAt !== undefined) {
        await assertBaseVersionCurrent(tx, args);
      }
      const marks =
        args.data.marks_obtained == null ||
        typeof args.data.marks_obtained === 'object'
          ? undefined
          : Number(args.data.marks_obtained);
      const expectedMax =
        args.data.max_marks == null || typeof args.data.max_marks === 'object'
          ? undefined
          : Number(args.data.max_marks);
      const lockedMax = await assertAssessmentsAcceptGradeWrites(
        tx,
        args.tenantId,
        [
          {
            assessmentId: args.assessmentId,
            marksObtained: marks,
            expectedMaxMarks: expectedMax,
          },
        ],
      );
      const result = await tx.grades.updateMany({
        where: {
          id: args.id,
          tenant_id: args.tenantId,
          verified_at: null,
        },
        data: {
          ...args.data,
          ...(lockedMax.has(args.assessmentId)
            ? { max_marks: lockedMax.get(args.assessmentId) }
            : {}),
        },
      });
      assertGradeMutated(result.count, args.id, 'modified');
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}

/**
 * PATCH /grades/:id: the bounded, server-recomputed update under the verified
 * lock and the optional base-version compare-and-set, then the audit line.
 */
export async function updateGradeChecked(
  prisma: PrismaService,
  audit: AuditService,
  grade: {
    id: string;
    assessment_id: string;
    marks_obtained: unknown;
    max_marks: unknown;
  },
  tenantId: string,
  updateDto: UpdateGradeDto,
  userId?: string,
): Promise<void> {
  // Bounds marks by max, persists the SERVER divisor (R106), recomputes letter.
  const data = await buildGradeUpdateData(prisma, tenantId, grade, updateDto);
  // Compare-and-set on verified_at: a concurrent publish between the read
  // and this write must not be overwritten (GRADE_LOCKED, race-safe).
  // base_version (when sent) is re-checked inside the same serializable tx.
  await updateGradeWithAssessmentLock(prisma, {
    id: grade.id,
    tenantId,
    assessmentId: grade.assessment_id,
    data,
    baseUpdatedAt: parseBaseVersion(updateDto.base_version),
  });
  logGradeMutation(audit, tenantId, userId, 'UPDATE', grade.id, {
    marksObtained: updateDto.marks_obtained,
    letterGrade: updateDto.letter_grade,
  });
}

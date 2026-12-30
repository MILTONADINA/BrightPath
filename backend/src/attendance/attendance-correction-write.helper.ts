import { DomainException } from '../common/errors/domain.exception';
import { persistAuditWrite } from '../audit/integrity/audit-dual-write.helper';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { isUniqueViolation } from './attendance-intent.helper';
import type { CommitRow } from './attendance-configured-commit.helper';
import {
  CORRECTION_SELECT,
  CorrectionView,
  toCorrectionView,
} from './attendance-correction.helper';
import {
  assertMarksEnabled,
  statusEnablementDbRefusal,
} from './attendance-status-enablement.helper';
import { CorrectAttendanceMarkDto } from './dto/attendance-correction.dto';
import { attendanceAuditSchoolId } from './attendance-audit-scope.helper';
import { attendanceMutationFact } from './attendance-audit-fact.helper';

/** The correction this intent appended, or null. A different request on it is a conflict. */
export async function correctionByIntent(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
  commit: CommitRow,
  dto: CorrectAttendanceMarkDto,
): Promise<CorrectionView | null> {
  const row = await prisma.attendance_corrections.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      intent_id: dto.intent_id,
    },
    select: CORRECTION_SELECT,
  });
  if (!row) return null;
  // Version n was reviewed against base n-1: the base is the version before it.
  if (
    row.commit_id !== commit.id ||
    row.learner_id !== dto.learner_id ||
    row.status !== dto.status ||
    row.reason !== dto.reason.trim() ||
    row.version_no - 1 !== dto.base_version_no
  ) {
    throw new DomainException(
      ErrorCode.ATTENDANCE_INTENT_CONFLICT,
      'This intent was already used for a different correction',
    );
  }
  return toCorrectionView(row);
}

/**
 * A correction's status must be one the commit's bound policy enables (FR-011). The
 * commit's own policy is used, the one its marks were validated against.
 */
export async function assertCorrectionStatusEnabled(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
  policyVersionId: string,
  status: string,
): Promise<void> {
  const policy = await prisma.attendance_policy_versions.findFirst({
    where: {
      id: policyVersionId,
      tenant_id: tenantId,
      organization_id: organizationId,
    },
    select: { configuration: true },
  });
  assertMarksEnabled(policy?.configuration ?? null, [{ status }]);
}

export async function appendCorrection(
  prisma: PrismaService,
  actorId: string,
  tenantId: string,
  organizationId: string,
  commit: CommitRow,
  dto: CorrectAttendanceMarkDto,
): Promise<CorrectionView> {
  const latest = await prisma.attendance_corrections.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      commit_id: commit.id,
      learner_id: dto.learner_id,
    },
    select: { version_no: true },
    orderBy: { version_no: 'desc' },
  });
  // The reviewer's base must still be the latest version (the commit mark is version 1).
  // A stale base is refused, never rebased onto the newer version.
  if (dto.base_version_no !== (latest?.version_no ?? 1)) {
    throw new DomainException(
      ErrorCode.ATTENDANCE_CORRECTION_CONFLICT,
      'This mark was corrected since you reviewed it; reload and review',
    );
  }
  try {
    const row = await prisma.$transaction(async (tx) => {
      const correction = await tx.attendance_corrections.create({
        data: {
          tenant_id: tenantId,
          organization_id: organizationId,
          commit_id: commit.id,
          session_id: commit.session_id,
          learner_id: dto.learner_id,
          intent_id: dto.intent_id,
          version_no: dto.base_version_no + 1,
          status: dto.status,
          reason: dto.reason.trim(),
          policy_version_id: commit.policy_version_id,
          corrected_by: actorId,
        },
        select: CORRECTION_SELECT,
      });
      await persistAuditWrite(
        prisma,
        {
          tenantId,
          schoolId: await attendanceAuditSchoolId(tx, tenantId, organizationId),
          userId: actorId,
          action: 'CREATE',
          resourceType: 'AttendanceCorrection',
          resourceId: correction.id,
        },
        {
          tx,
          fact: attendanceMutationFact({
            tenantId,
            organizationId,
            operation: 'attendance.mark.correct',
            actorId,
            intentId: dto.intent_id,
            outcomeVersion: correction.version_no,
            targetRef: `attendance_corrections:${correction.id}`,
          }),
        },
      );
      return correction;
    });
    return toCorrectionView(row);
  } catch (error) {
    const enablement = statusEnablementDbRefusal(error);
    if (enablement) throw enablement;
    if (!isUniqueViolation(error)) throw error;
    // A concurrent correction took this version number, or the same intent won.
    // The same intent returns its own correction; anything else is a lost race.
    const winner = await correctionByIntent(
      prisma,
      tenantId,
      organizationId,
      commit,
      dto,
    );
    if (winner) return winner;
    throw new DomainException(
      ErrorCode.ATTENDANCE_CORRECTION_CONFLICT,
      'Another correction of this mark was recorded concurrently; reload and review',
    );
  }
}

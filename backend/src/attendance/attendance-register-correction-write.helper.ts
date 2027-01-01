import type { Prisma } from '@prisma/client';
import { persistAuditWrite } from '../audit/integrity/audit-dual-write.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { atTimestampVersion } from '../common/timestamp-version';
import type { PrismaService } from '../prisma/prisma.service';
import { attendanceMutationFact } from './attendance-audit-fact.helper';
import { attendanceAuditSchoolId } from './attendance-audit-scope.helper';
import { effectiveEntry } from './attendance-effective-mark.helper';
import { isUniqueViolation } from './attendance-intent.helper';
import {
  CORRECTABLE_REGISTER_STATUSES,
  intentReused,
  toRegisterCorrectionView,
  type RegisterScope,
} from './attendance-register-correction.helper';
import type {
  CorrectRegisterMarkDto,
  RegisterCorrectionViewDto,
} from './dto/attendance-register-correction.dto';

/** The version this intent appended, or null. A different request on it is a conflict. */
export async function registerCorrectionByIntent(
  prisma: PrismaService,
  actorId: string,
  scope: RegisterScope,
  dto: CorrectRegisterMarkDto,
): Promise<RegisterCorrectionViewDto | null> {
  const row = await prisma.attendance_entry_corrections.findFirst({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      intent_id: dto.intent_id,
    },
  });
  if (!row) return null;
  // Rule 16: the intent is its sender's.
  if (
    row.corrected_by !== actorId ||
    row.attendance_record_id !== scope.recordId ||
    row.student_id !== dto.student_id ||
    row.status !== dto.status ||
    row.previous_status !== dto.base_status ||
    row.reason !== dto.reason.trim() ||
    row.version_no - 1 !== dto.base_version_no
  ) {
    throw intentReused();
  }
  return toRegisterCorrectionView(row);
}

/** The effective mark: the latest version, or the stored entry as version 1. */
export async function currentRegisterMark(
  prisma: PrismaService,
  scope: RegisterScope,
  studentId: string,
) {
  const entry = await prisma.attendance_entries.findFirst({
    where: {
      attendance_record_id: scope.recordId,
      student_id: studentId,
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
    },
    select: { id: true, status: true },
  });
  if (!entry) {
    throw new DomainException(
      ErrorCode.ATTENDANCE_MARK_NOT_FOUND,
      'The learner has no stored mark on this register',
    );
  }
  const latest = await prisma.attendance_entry_corrections.findFirst({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      attendance_entry_id: entry.id,
    },
    select: {
      version_no: true,
      status: true,
      organization_id: true,
      corrected_at: true,
    },
    orderBy: { version_no: 'desc' },
  });
  const { status } = effectiveEntry(
    {
      status: entry.status,
      attendance_entry_corrections: latest ? [latest] : [],
    },
    scope.organizationId,
  );
  return { entryId: entry.id, versionNo: latest?.version_no ?? 1, status };
}

/** The register bump, the version and its audit fact, in the caller's transaction. */
export async function insertRegisterCorrection(
  prisma: PrismaService,
  tx: Prisma.TransactionClient,
  actorId: string,
  scope: RegisterScope,
  register: { updated_at: Date },
  mark: { entryId: string; versionNo: number; status: string },
  dto: CorrectRegisterMarkDto,
) {
  const { tenantId, organizationId, recordId } = scope;
  const bumped = await tx.attendance_records.updateMany({
    where: {
      id: recordId,
      tenant_id: tenantId,
      organization_id: organizationId,
      status: { in: CORRECTABLE_REGISTER_STATUSES },
      updated_at: atTimestampVersion(register.updated_at),
    },
    data: {
      updated_at: new Date(
        Math.max(Date.now(), register.updated_at.getTime() + 1),
      ),
    },
  });
  if (bumped.count !== 1) {
    throw new DomainException(
      ErrorCode.ATTENDANCE_CORRECTION_CONFLICT,
      'The register changed while it was being corrected; reload and review',
    );
  }
  const created = await tx.attendance_entry_corrections.create({
    data: {
      tenant_id: tenantId,
      organization_id: organizationId,
      attendance_record_id: recordId,
      attendance_entry_id: mark.entryId,
      student_id: dto.student_id,
      intent_id: dto.intent_id,
      version_no: mark.versionNo + 1,
      status: dto.status,
      previous_status: mark.status,
      reason: dto.reason.trim(),
      corrected_by: actorId,
    },
  });
  await persistAuditWrite(
    prisma,
    {
      tenantId,
      schoolId: await attendanceAuditSchoolId(tx, tenantId, organizationId),
      userId: actorId,
      action: 'CREATE',
      resourceType: 'AttendanceEntryCorrection',
      resourceId: created.id,
    },
    {
      tx,
      fact: attendanceMutationFact({
        tenantId,
        organizationId,
        operation: 'attendance.register.mark.correct',
        actorId,
        intentId: dto.intent_id,
        outcomeVersion: created.version_no,
        targetRef: `attendance_entry_corrections:${created.id}`,
      }),
    },
  );
  return created;
}

/**
 * Appends the version in one transaction with the register's own version bump.
 * That UPDATE carries the status and the version read before the mark, so an
 * approval or a mark written after the read refuses the correction (every entry
 * write advances the register). The stored entry is not written.
 */
export async function appendRegisterCorrection(
  prisma: PrismaService,
  actorId: string,
  scope: RegisterScope,
  register: { updated_at: Date },
  mark: { entryId: string; versionNo: number; status: string },
  dto: CorrectRegisterMarkDto,
  authorize: (tx: Prisma.TransactionClient) => Promise<void>,
): Promise<RegisterCorrectionViewDto> {
  try {
    const row = await prisma.$transaction(
      async (tx: Prisma.TransactionClient) => {
        await authorize(tx);
        return insertRegisterCorrection(
          prisma,
          tx,
          actorId,
          scope,
          register,
          mark,
          dto,
        );
      },
    );
    return toRegisterCorrectionView(row);
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    // The same intent won and returns its version; anything else lost the race.
    const winner = await registerCorrectionByIntent(
      prisma,
      actorId,
      scope,
      dto,
    );
    if (winner) return winner;
    throw new DomainException(
      ErrorCode.ATTENDANCE_CORRECTION_CONFLICT,
      'Another correction of this mark was recorded concurrently; reload and review',
    );
  }
}

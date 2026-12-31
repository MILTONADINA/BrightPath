import type { Prisma } from '@prisma/client';
import { persistAuditWrite } from '../audit/integrity/audit-dual-write.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import { attendanceMutationFact } from './attendance-audit-fact.helper';
import { attendanceAuditSchoolId } from './attendance-audit-scope.helper';
import { isUniqueViolation } from './attendance-intent.helper';
import { ATTENDANCE_RECORD_STATUS } from './attendance-record-status';
import {
  intentReused,
  toReopeningView,
  type RegisterScope,
} from './attendance-register-correction.helper';
import type {
  RegisterReopeningViewDto,
  ReopenRegisterDto,
} from './dto/attendance-register-correction.dto';

async function reopeningByIntent(
  prisma: PrismaService,
  scope: RegisterScope,
  dto: ReopenRegisterDto,
): Promise<RegisterReopeningViewDto | null> {
  const row = await prisma.attendance_register_reopenings.findFirst({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      intent_id: dto.intent_id,
    },
  });
  if (!row) return null;
  if (
    row.attendance_record_id !== scope.recordId ||
    row.reason !== dto.reason.trim()
  ) {
    throw intentReused();
  }
  return toReopeningView(row);
}

/**
 * Approved -> submitted, with the reason appended and audited in the same
 * transaction. No mark is written. A replayed intent returns its own reopening,
 * so a lost response never reopens a register that was approved again.
 */
export async function reopenApprovedRegister(
  prisma: PrismaService,
  actorId: string,
  scope: RegisterScope,
  dto: ReopenRegisterDto,
): Promise<RegisterReopeningViewDto> {
  const replay = await reopeningByIntent(prisma, scope, dto);
  if (replay) return replay;
  const { tenantId, organizationId, recordId } = scope;
  const leaf = {
    id: recordId,
    tenant_id: tenantId,
    organization_id: organizationId,
  };
  const register = await prisma.attendance_records.findFirst({
    where: leaf,
    select: { status: true, updated_at: true },
  });
  const notApproved = () =>
    new DomainException(
      ErrorCode.ATTENDANCE_CORRECTION_CONFLICT,
      'Only an approved register is reopened',
      { register_status: register?.status },
    );
  if (register?.status !== ATTENDANCE_RECORD_STATUS.APPROVED) {
    throw notApproved();
  }
  try {
    const row = await prisma.$transaction(
      async (tx: Prisma.TransactionClient) => {
        const reopened = await tx.attendance_records.updateMany({
          where: { ...leaf, status: ATTENDANCE_RECORD_STATUS.APPROVED },
          data: {
            status: ATTENDANCE_RECORD_STATUS.SUBMITTED,
            updated_at: new Date(
              Math.max(Date.now(), register.updated_at.getTime() + 1),
            ),
          },
        });
        if (reopened.count !== 1) throw notApproved();
        const created = await tx.attendance_register_reopenings.create({
          data: {
            tenant_id: tenantId,
            organization_id: organizationId,
            attendance_record_id: recordId,
            intent_id: dto.intent_id,
            reason: dto.reason.trim(),
            reopened_by: actorId,
          },
        });
        await persistAuditWrite(
          prisma,
          {
            tenantId,
            schoolId: await attendanceAuditSchoolId(
              tx,
              tenantId,
              organizationId,
            ),
            userId: actorId,
            action: 'UPDATE',
            resourceType: 'AttendanceRecord',
            resourceId: recordId,
            changes: { status: ATTENDANCE_RECORD_STATUS.SUBMITTED },
          },
          {
            tx,
            fact: attendanceMutationFact({
              tenantId,
              organizationId,
              operation: 'attendance.register.reopen',
              actorId,
              intentId: dto.intent_id,
              outcomeVersion: 1,
              targetRef: `attendance_register_reopenings:${created.id}`,
            }),
          },
        );
        return created;
      },
    );
    return toReopeningView(row);
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    const winner = await reopeningByIntent(prisma, scope, dto);
    if (winner) return winner;
    throw error;
  }
}

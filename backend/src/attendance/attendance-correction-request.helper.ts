import type { Prisma } from '@prisma/client';
import { persistAuditWrite } from '../audit/integrity/audit-dual-write.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import {
  attendanceMutationFact,
  type AttendanceAuditOperation,
} from './attendance-audit-fact.helper';
import { attendanceAuditSchoolId } from './attendance-audit-scope.helper';
import { intentReused } from './attendance-register-correction.helper';
import type { CorrectRegisterMarkDto } from './dto/attendance-register-correction.dto';
import type {
  CorrectionRequestViewDto,
  DecideCorrectionRequestDto,
} from './dto/attendance-correction-request.dto';

export const CORRECTION_REQUESTS_FEATURE = 'Attendance correction approvals';
export const CORRECTION_REQUESTS_MIGRATION =
  '20261231000000_attendance_correction_requests.sql';

export interface RequestRow {
  id: string;
  tenant_id: string;
  organization_id: string;
  attendance_record_id: string;
  student_id: string;
  intent_id: string;
  base_version_no: number;
  base_status: string;
  status: string;
  reason: string;
  requested_by: string;
  requested_at: Date;
  state: string;
  decided_by: string | null;
  decision_intent_id: string | null;
  decision_reason: string | null;
}

export function toRequestView(row: RequestRow): CorrectionRequestViewDto {
  return {
    request_id: row.id,
    record_id: row.attendance_record_id,
    student_id: row.student_id,
    intent_id: row.intent_id,
    base_version_no: row.base_version_no,
    base_status: row.base_status,
    status: row.status,
    reason: row.reason,
    state: row.state,
    requested_by: row.requested_by,
    requested_at: row.requested_at.toISOString(),
  };
}

/** The request this intent stored, or null. Another person or content conflicts. */
export async function requestByIntent(
  prisma: PrismaService,
  actorId: string,
  tenantId: string,
  organizationId: string,
  recordId: string,
  dto: CorrectRegisterMarkDto,
): Promise<CorrectionRequestViewDto | null> {
  const row = await prisma.attendance_correction_requests.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      intent_id: dto.intent_id,
    },
  });
  if (!row) return null;
  if (
    row.requested_by !== actorId ||
    row.attendance_record_id !== recordId ||
    row.student_id !== dto.student_id ||
    row.status !== dto.status ||
    row.base_status !== dto.base_status ||
    row.base_version_no !== dto.base_version_no ||
    row.reason !== dto.reason.trim()
  ) {
    throw intentReused();
  }
  return toRequestView(row);
}

/** A decided request answers only its own decider, decision and reason. */
export function decidedReplay(
  row: RequestRow,
  actorId: string,
  dto: DecideCorrectionRequestDto,
): CorrectionRequestViewDto {
  if (row.decision_intent_id !== dto.intent_id) {
    throw new DomainException(
      ErrorCode.ATTENDANCE_CORRECTION_CONFLICT,
      'This request was already decided',
      { state: row.state },
    );
  }
  if (
    row.decided_by !== actorId ||
    row.state !== (dto.decision === 'approve' ? 'approved' : 'rejected') ||
    row.base_version_no !== dto.base_version_no ||
    row.decision_reason !== dto.reason.trim()
  ) {
    throw intentReused();
  }
  return toRequestView(row);
}

/** The audit fact of one request or decision, in the writing transaction. */
export async function auditRequest(
  prisma: PrismaService,
  tx: Prisma.TransactionClient,
  actorId: string,
  row: { id: string; tenant_id: string; organization_id: string },
  operation: AttendanceAuditOperation,
  intentId: string,
  action: 'CREATE' | 'UPDATE',
): Promise<void> {
  const { tenant_id: tenantId, organization_id: organizationId } = row;
  await persistAuditWrite(
    prisma,
    {
      tenantId,
      schoolId: await attendanceAuditSchoolId(tx, tenantId, organizationId),
      userId: actorId,
      action,
      resourceType: 'AttendanceCorrectionRequest',
      resourceId: row.id,
    },
    {
      tx,
      fact: attendanceMutationFact({
        tenantId,
        organizationId,
        operation,
        actorId,
        intentId,
        outcomeVersion: action === 'CREATE' ? 1 : 2,
        targetRef: `attendance_correction_requests:${row.id}`,
      }),
    },
  );
}

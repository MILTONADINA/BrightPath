import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { ATTENDANCE_RECORD_STATUS } from './attendance-record-status';
import type {
  RegisterCorrectionViewDto,
  RegisterReopeningViewDto,
} from './dto/attendance-register-correction.dto';

export const REGISTER_CORRECTIONS_FEATURE = 'Attendance register corrections';
export const REGISTER_CORRECTIONS_MIGRATION =
  '20261229224000_attendance_register_corrections.sql';

/** An allow list: draft, approved and any other status refuse a correction. */
export const CORRECTABLE_REGISTER_STATUSES: string[] = [
  ATTENDANCE_RECORD_STATUS.SUBMITTED,
  ATTENDANCE_RECORD_STATUS.COMPLETED,
];

export interface RegisterScope {
  tenantId: string;
  organizationId: string;
  recordId: string;
}

export function registerNotCorrectable(status: string): DomainException {
  return new DomainException(
    ErrorCode.ATTENDANCE_CORRECTION_CONFLICT,
    status === ATTENDANCE_RECORD_STATUS.DRAFT
      ? 'A draft register is edited, not corrected'
      : 'This register takes no correction until its approver reopens it',
    { register_status: status },
  );
}

export function intentReused(): DomainException {
  return new DomainException(
    ErrorCode.ATTENDANCE_INTENT_CONFLICT,
    'This intent was already used for a different request',
  );
}

export interface CorrectionRow {
  id: string;
  attendance_record_id: string;
  student_id: string;
  intent_id: string;
  version_no: number;
  status: string;
  previous_status: string;
  reason: string;
  corrected_by: string;
  corrected_at: Date;
}

export function toRegisterCorrectionView(
  row: CorrectionRow,
): RegisterCorrectionViewDto {
  return {
    correction_id: row.id,
    record_id: row.attendance_record_id,
    student_id: row.student_id,
    intent_id: row.intent_id,
    version_no: row.version_no,
    status: row.status,
    previous_status: row.previous_status,
    reason: row.reason,
    corrected_by: row.corrected_by,
    corrected_at: row.corrected_at.toISOString(),
  };
}

export interface ReopeningRow {
  id: string;
  attendance_record_id: string;
  intent_id: string;
  reason: string;
  reopened_by: string;
  reopened_at: Date;
}

export function toReopeningView(row: ReopeningRow): RegisterReopeningViewDto {
  return {
    reopening_id: row.id,
    record_id: row.attendance_record_id,
    intent_id: row.intent_id,
    status: ATTENDANCE_RECORD_STATUS.SUBMITTED,
    reason: row.reason,
    reopened_by: row.reopened_by,
    reopened_at: row.reopened_at.toISOString(),
  };
}

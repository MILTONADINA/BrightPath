import type {
  ApiHeaderOptions,
  ApiOperationOptions,
  ApiParamOptions,
  ApiResponseNoStatusOptions,
} from '@nestjs/swagger';
import { TertiaryAttendanceCaptureRecordResultDto } from './dto/capture-record.dto';
import { TertiaryAttendanceCaptureRemarkResultDto } from './dto/capture-remark.dto';
import { TertiaryAttendanceCaptureSignalResultDto } from './dto/capture-signal.dto';

/** Swagger decorator arguments of TertiaryAttendanceCaptureController. */
export const KEY_HEADER: ApiHeaderOptions = {
  name: 'Idempotency-Key',
  required: true,
  description:
    'Client-generated key bound with body intent_id; same key + different payload answers 409 IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
} as const;
export const CLASS_FORBIDDEN: ApiResponseNoStatusOptions = {
  description:
    'TERTIARY_ATTENDANCE_DISABLED or TERTIARY_ATTENDANCE_METHOD_NOT_APPROVED (names the missing decision); school scope denial',
};
export const CLASS_NOT_FOUND: ApiResponseNoStatusOptions = {
  description:
    'Unknown, foreign or unauthorised session/record (identical body)',
};
export const CLASS_BAD_REQUEST: ApiResponseNoStatusOptions = {
  description: 'Validation failed or Idempotency-Key header missing',
};
export const SESSION_ID_PARAM: ApiParamOptions = {
  name: 'id',
  format: 'uuid',
  description: 'Course session id',
};
export const SUBMIT_SIGNAL_OPERATION: ApiOperationOptions = {
  summary:
    'Submit a capture signal; stored as evidence only, never a decision (FR-006, FR-010)',
};
export const SUBMIT_SIGNAL_CREATED: ApiResponseNoStatusOptions = {
  type: TertiaryAttendanceCaptureSignalResultDto,
};
export const SUBMIT_SIGNAL_CONFLICT: ApiResponseNoStatusOptions = {
  description:
    'TERTIARY_ATTENDANCE_SIGNAL_REJECTED (capture_time_invalid); IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
};
export const COMMIT_RECORD_OPERATION: ApiOperationOptions = {
  summary:
    'Commit one deliberate attendance decision; receipt time is server-set (FR-006, FR-007)',
};
export const RECORD_CREATED: ApiResponseNoStatusOptions = {
  type: TertiaryAttendanceCaptureRecordResultDto,
};
export const COMMIT_RECORD_CONFLICT: ApiResponseNoStatusOptions = {
  description:
    'TERTIARY_ATTENDANCE_ROSTER_STALE, TERTIARY_ATTENDANCE_POLICY_STALE, TERTIARY_ATTENDANCE_VERSION_CONFLICT (base mismatch or a concurrent lecturer won), TERTIARY_ATTENDANCE_SIGNAL_REJECTED (session_mismatch, client_receipt_time, operation_identity); nothing changes',
};
export const RECORD_ID_PARAM: ApiParamOptions = {
  name: 'id',
  format: 'uuid',
  description: 'Attendance record id',
};
export const CORRECT_RECORD_OPERATION: ApiOperationOptions = {
  summary:
    'Correct a decision: mandatory reason, appends a superseding version (FR-007)',
};
export const CORRECT_RECORD_CONFLICT: ApiResponseNoStatusOptions = {
  description:
    'TERTIARY_ATTENDANCE_VERSION_CONFLICT; IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
};
export const WRITE_REMARK_OPERATION: ApiOperationOptions = {
  summary:
    'Write a remark for an approved purpose, audience and retention; clinical refused (FR-007)',
};
export const WRITE_REMARK_OK: ApiResponseNoStatusOptions = {
  type: TertiaryAttendanceCaptureRemarkResultDto,
};
export const WRITE_REMARK_CONFLICT: ApiResponseNoStatusOptions = {
  description:
    'TERTIARY_ATTENDANCE_POLICY_PENDING_REVIEW (no_approval, purpose_not_approved, audience_not_approved, retention_missing, clinical_requires_sensitive_field); TERTIARY_ATTENDANCE_VERSION_CONFLICT',
};

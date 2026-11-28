import type {
  ApiOperationOptions,
  ApiParamOptions,
  ApiResponseNoStatusOptions,
} from '@nestjs/swagger';
import {
  TertiaryNoticeDeliveryPageDto,
  TertiaryNoticeViewDto,
} from './dto/tertiary-notices.dto';
import {
  TertiaryExcuseEvidenceViewDto,
  TertiaryExcuseOutcomeViewDto,
} from './dto/tertiary-excuses.dto';

/** Swagger decorator arguments of TertiaryAttendanceNoticesController. */
export const CLASS_UNAUTHORIZED: ApiResponseNoStatusOptions = {
  description: 'Unauthorized',
};
export const CLASS_FORBIDDEN: ApiResponseNoStatusOptions = {
  description: 'TERTIARY_ATTENDANCE.CAPABILITY.REQUIRED or no school scope',
};
export const CLASS_NOT_FOUND: ApiResponseNoStatusOptions = {
  description: 'TERTIARY_ATTENDANCE.RESOURCE.NOT_FOUND (opacity)',
};
export const ISSUE_NOTICE_OPERATION: ApiOperationOptions = {
  summary:
    'Issue an advisory notice (or an attributable correction); never a decision',
};
export const NOTICE_CREATED: ApiResponseNoStatusOptions = {
  type: TertiaryNoticeViewDto,
};
export const ISSUE_NOTICE_CONFLICT: ApiResponseNoStatusOptions = {
  description:
    'TERTIARY_ATTENDANCE.POLICY.MISSING or TERTIARY_ATTENDANCE.BASE.STALE',
};
export const WITHDRAW_NOTICE_OPERATION: ApiOperationOptions = {
  summary: 'Withdraw an issued notice; pending deliveries stop',
};
export const ID_PARAM: ApiParamOptions = { name: 'id', format: 'uuid' };
export const DELIVERIES_OPERATION: ApiOperationOptions = {
  summary: 'Per-channel delivery state and denial code (no message body)',
};
export const DELIVERIES_OK: ApiResponseNoStatusOptions = {
  type: TertiaryNoticeDeliveryPageDto,
};
export const REQUEST_EXCUSE_OPERATION: ApiOperationOptions = {
  summary: 'Request an absence excuse; health evidence is stored quarantined',
};
export const EXCUSE_CREATED: ApiResponseNoStatusOptions = {
  type: TertiaryExcuseOutcomeViewDto,
};
export const REQUEST_EXCUSE_CONFLICT: ApiResponseNoStatusOptions = {
  description: 'TERTIARY_ATTENDANCE.POLICY.MISSING',
};
export const DECIDE_EXCUSE_OPERATION: ApiOperationOptions = {
  summary: 'Decide an excuse (operational outcome; append-only versions)',
};
export const DECIDE_EXCUSE_CONFLICT: ApiResponseNoStatusOptions = {
  description:
    'TERTIARY_ATTENDANCE.EVIDENCE.PENDING or TERTIARY_ATTENDANCE.BASE.STALE',
};
export const EXCUSE_OUTCOME_OPERATION: ApiOperationOptions = {
  summary: 'Operational outcome of an excuse (lecturer view, no evidence)',
};
export const EXCUSE_OUTCOME_OK: ApiResponseNoStatusOptions = {
  type: TertiaryExcuseOutcomeViewDto,
};
export const EXCUSE_EVIDENCE_OPERATION: ApiOperationOptions = {
  summary:
    'Restricted excuse evidence (health-evidence reviewer only; audited)',
};
export const EXCUSE_EVIDENCE_OK: ApiResponseNoStatusOptions = {
  type: TertiaryExcuseEvidenceViewDto,
};

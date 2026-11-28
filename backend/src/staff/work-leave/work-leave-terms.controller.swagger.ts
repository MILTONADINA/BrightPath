/**
 * Swagger decorator options for work-leave-terms.controller,
 * held as named constants so the controller stays under its line cap.
 * Each constant is typed with its decorator's own options type; the
 * generated OpenAPI document is unchanged.
 */
import type {
  ApiOperationOptions,
  ApiResponseNoStatusOptions,
  ApiResponseOptions,
} from '@nestjs/swagger';
import * as WLRes from './dto/work-leave-route-response.dto';
import * as WLCmd from './dto/work-leave-command-response.dto';

export const CONTROLLER_UNAUTHORIZED: ApiResponseNoStatusOptions = {
  description: 'Unauthorized',
};
export const CONTROLLER_FORBIDDEN: ApiResponseNoStatusOptions = {
  description: 'Capability not granted',
};
export const CONTROLLER_NOT_FOUND: ApiResponseNoStatusOptions = {
  description: 'Not found in caller scope',
};
export const RECORD_RELATIONSHIP_OPERATION: ApiOperationOptions = {
  summary: 'Record an employment relationship with contract evidence (FR-002)',
};
export const RECORD_RELATIONSHIP_CONFLICT: ApiResponseNoStatusOptions = {
  description: 'Overlapping relationship',
};
export const RECORD_RELATIONSHIP_RESPONSE_201: ApiResponseOptions = {
  status: 201,
  type: WLCmd.StaffWorkLeaveRelationshipRowDto,
  description: 'Created',
};
export const CHANGE_TERMS_OPERATION: ApiOperationOptions = {
  summary:
    'Append an effective term version under CAS expected_version (FR-001)',
};
export const CHANGE_TERMS_CONFLICT: ApiResponseNoStatusOptions = {
  description: 'Stale base version or overlapping effective date',
};
export const CHANGE_TERMS_RESPONSE_201: ApiResponseOptions = {
  status: 201,
  type: WLRes.StaffWorkLeaveTermVersionDto,
  description: 'Created',
};
export const LIST_TERMS_OPERATION: ApiOperationOptions = {
  summary: 'Read term version history (keyset, <= 100)',
};
export const LIST_TERMS_OK: ApiResponseNoStatusOptions = {
  description: 'Term versions',
  type: WLRes.StaffWorkLeaveTermsPageResponseDto,
};
export const ACKNOWLEDGE_OPERATION: ApiOperationOptions = {
  summary: 'Bind employee notice or acceptance to the exact version (FR-001)',
};
export const ACKNOWLEDGE_CREATED: ApiResponseNoStatusOptions = {
  description: 'The recorded acknowledgement',
  type: WLRes.StaffWorkLeaveNoticeAcknowledgementResponseDto,
};
export const DRAFT_SCHEDULE_OPERATION: ApiOperationOptions = {
  summary: 'Draft a work schedule version; planned work only (FR-003)',
};
export const DRAFT_SCHEDULE_CONFLICT: ApiResponseNoStatusOptions = {
  description: 'Stale base version or overlapping effective date',
};
export const DRAFT_SCHEDULE_RESPONSE_201: ApiResponseOptions = {
  status: 201,
  type: WLRes.StaffWorkLeaveScheduleVersionResponseDto,
  description: 'Created',
};
export const PUBLISH_SCHEDULE_OPERATION: ApiOperationOptions = {
  summary:
    'Publish a schedule version; the prior one stays effective for its dates',
};
export const PUBLISH_SCHEDULE_OK: ApiResponseNoStatusOptions = {
  description: 'The published schedule version',
  type: WLRes.StaffWorkLeaveScheduleVersionResponseDto,
};

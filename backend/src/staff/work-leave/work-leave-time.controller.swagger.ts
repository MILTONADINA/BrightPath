/**
 * Swagger decorator options for work-leave-time.controller,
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

export const CONTROLLER_UNAUTHORIZED: ApiResponseNoStatusOptions = {
  description: 'Unauthorized',
};
export const CONTROLLER_FORBIDDEN: ApiResponseNoStatusOptions = {
  description: 'Capability not granted or channel not admitted',
};
export const CONTROLLER_NOT_FOUND: ApiResponseNoStatusOptions = {
  description: 'Not found in caller scope',
};
export const MANUAL_OPERATION: ApiOperationOptions = {
  summary: 'Manual time entry with source and uncertainty (FR-005)',
};
export const MANUAL_CREATED: ApiResponseNoStatusOptions = {
  description: 'The recorded observation',
  type: WLRes.StaffWorkLeaveTimeObservationResponseDto,
};
export const QR_OPERATION: ApiOperationOptions = {
  summary: 'QR clock event bound to device and person (FR-006)',
};
export const QR_UNPROCESSABLE_ENTITY: ApiResponseNoStatusOptions = {
  description: 'Replayed, copied or wrongly bound capture',
};
export const QR_RESPONSE_201: ApiResponseOptions = {
  status: 201,
  type: WLRes.StaffWorkLeaveTimeObservationResponseDto,
  description: 'Created',
};
export const CARD_OPERATION: ApiOperationOptions = {
  summary: 'Card clock event bound to the current card assignment (FR-007)',
};
export const CARD_UNPROCESSABLE_ENTITY: ApiResponseNoStatusOptions = {
  description: 'Replayed, reassigned or duplicated card',
};
export const CARD_RESPONSE_201: ApiResponseOptions = {
  status: 201,
  type: WLRes.StaffWorkLeaveTimeObservationResponseDto,
  description: 'Created',
};
export const LOCATION_OPERATION: ApiOperationOptions = {
  summary:
    'Location-origin observation; off unless separately approved (FR-008)',
};
export const LOCATION_CREATED: ApiResponseNoStatusOptions = {
  description: 'The recorded observation',
  type: WLRes.StaffWorkLeaveTimeObservationResponseDto,
};
export const BIOMETRIC_OPERATION: ApiOperationOptions = {
  summary:
    'Biometric-origin observation; off unless separately approved (FR-009)',
};
export const BIOMETRIC_CREATED: ApiResponseNoStatusOptions = {
  description: 'The recorded observation',
  type: WLRes.StaffWorkLeaveTimeObservationResponseDto,
};
export const DAYS_OPERATION: ApiOperationOptions = {
  summary: 'Scheduled, observed and leave per day; never "absent" (FR-004)',
};
export const DAYS_OK: ApiResponseNoStatusOptions = {
  description: 'Per-day schedule, observations and leave',
  type: WLRes.StaffWorkLeaveDaysResponseDto,
};
export const CAPABILITIES_OPERATION: ApiOperationOptions = {
  summary: 'Effective capture channel settings for a school (default off)',
};
export const CAPABILITIES_OK: ApiResponseNoStatusOptions = {
  description: 'Effective capture channels',
  type: WLRes.StaffWorkLeaveCaptureCapabilitiesResponseDto,
};

import type {
  ApiHeaderOptions,
  ApiOperationOptions,
  ApiResponseNoStatusOptions,
} from '@nestjs/swagger';
import {
  TertiaryAttendancePublicationResponseDto,
  TertiaryAttendanceSessionBatchResponseDto,
} from './dto/session-batch.dto';
import { TertiaryAttendanceSessionVersionDto } from './dto/session-correction.dto';
import {
  TertiaryAttendanceRosterResponseDto,
  TertiaryAttendanceSessionPageDto,
} from './dto/session-query.dto';

const DENIAL =
  'TERTIARY_ATTENDANCE_DISABLED (operation not admitted: flag, method or capability) or school out of scope';

/** Swagger decorator arguments of TertiaryAttendanceSessionsController. */
export const CLASS_UNAUTHORIZED: ApiResponseNoStatusOptions = {
  description: 'Unauthorized',
};
export const CLASS_FORBIDDEN: ApiResponseNoStatusOptions = {
  description: DENIAL,
};
export const IDEMPOTENCY_KEY_HEADER: ApiHeaderOptions = {
  name: 'Idempotency-Key',
  required: true,
};
export const DRAFT_OPERATION: ApiOperationOptions = {
  summary:
    'Draft an immutable session batch for one offering, period and timetable version',
};
export const DRAFT_CREATED: ApiResponseNoStatusOptions = {
  type: TertiaryAttendanceSessionBatchResponseDto,
};
export const VERSION_CONFLICT: ApiResponseNoStatusOptions = {
  description:
    'TERTIARY_ATTENDANCE_VERSION_CONFLICT or IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
};
export const PUBLISH_OPERATION: ApiOperationOptions = {
  summary:
    'Publish a drafted batch; the prior live version is retained as superseded',
};
export const PUBLISH_CREATED: ApiResponseNoStatusOptions = {
  type: TertiaryAttendancePublicationResponseDto,
};
export const NOT_FOUND: ApiResponseNoStatusOptions = {
  description: 'RESOURCE.NOT_FOUND (also for another school or tenant)',
};
export const LIST_OPERATION: ApiOperationOptions = {
  summary:
    'List current published session versions (keyset, default 25, max 100)',
};
export const LIST_OK: ApiResponseNoStatusOptions = {
  type: TertiaryAttendanceSessionPageDto,
};
export const CORRECT_OPERATION: ApiOperationOptions = {
  summary: 'Correct or cancel a session through the approved session policy',
};
export const CORRECT_CREATED: ApiResponseNoStatusOptions = {
  type: TertiaryAttendanceSessionVersionDto,
};
export const CORRECT_CONFLICT: ApiResponseNoStatusOptions = {
  description: 'TERTIARY_ATTENDANCE_TRANSITION_INVALID',
};
export const ROSTER_OPERATION: ApiOperationOptions = {
  summary: 'Open a session roster stamped with roster and policy versions',
};
export const ROSTER_OK: ApiResponseNoStatusOptions = {
  type: TertiaryAttendanceRosterResponseDto,
};

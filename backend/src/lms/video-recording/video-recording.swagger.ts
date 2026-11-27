import { LmsVideoRecordingStateResponseDto } from './dto/lms-video-recording-response.dto';

/** Swagger decorator arguments of VideoRecordingController. */
export const START_OP = {
  summary: 'Start recording a lesson (off by default)',
};
export const LESSON_ID_PARAM = {
  name: 'id',
  format: 'uuid',
  description: 'Lesson id',
};
export const START_OK = {
  type: LmsVideoRecordingStateResponseDto,
  description:
    'Recording started (or the original result of a replayed intent)',
};
export const BAD_REQUEST = {
  status: 400,
  description: 'Invalid body or missing Idempotency-Key',
};
export const START_FORBIDDEN = {
  status: 403,
  description:
    'LMS.VIDEO.RECORDING_NOT_AUTHORIZED: the record operation is disabled, or host authority, lawful-purpose/consent grant, notice, minor protection, retention, captions/transcript, provider controls or emergency stop is missing or withdrawn',
};
export const LESSON_NOT_FOUND = {
  status: 404,
  description: 'RESOURCE.NOT_FOUND: unknown or out-of-scope lesson',
};
export const START_CONFLICT = {
  status: 409,
  description: 'A recording is already active or a concurrent transition won',
};
export const STOP_OP = { summary: 'Stop the active recording (host only)' };
export const STOP_OK = {
  type: LmsVideoRecordingStateResponseDto,
  description: 'Recording stopped, or already not recording',
};
export const STOP_FORBIDDEN = {
  status: 403,
  description:
    'LMS.VIDEO.RECORDING_NOT_AUTHORIZED: caller is not the current lesson host',
};
export const TRANSITION_CONFLICT = {
  status: 409,
  description: 'A concurrent transition won',
};
export const EMERGENCY_STOP_OP = {
  summary:
    'Emergency-stop recording (host or emergency-stop capability holder)',
};
export const EMERGENCY_STOP_OK = {
  type: LmsVideoRecordingStateResponseDto,
  description:
    'Recording emergency-stopped, or nothing was recording (the attempt is audited)',
};
export const EMERGENCY_STOP_FORBIDDEN = {
  status: 403,
  description:
    'LMS.VIDEO.RECORDING_NOT_AUTHORIZED: neither the current host nor an emergency-stop holder',
};

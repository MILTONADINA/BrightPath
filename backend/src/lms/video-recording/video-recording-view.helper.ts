import { Prisma } from '@prisma/client';
import { ConflictException } from '@nestjs/common';
import type {
  LmsVideoRecordingConsentState,
  LmsVideoRecordingStateResponseDto,
  LmsVideoRecordingViewState,
} from './dto/lms-video-recording-response.dto';
import type { RecordingAuthorizationFacts } from '../../common/graph-lms-video-provider-policy-helper';
import type { RecordingLessonScope } from './video-recording-store.helper';

/** The recording columns the view reads (never `storage_object_ref`). */
export interface RecordingRowView {
  readonly id: string;
  readonly state: string;
}

/** The grant columns the view and the start verdict read. */
export interface AuthorizationRowView {
  readonly id: string;
  readonly lawful_basis_ref: string | null;
  readonly notice_ref: string | null;
  readonly minor_protection_ref: string | null;
  readonly retention_ref: string | null;
  readonly caption_ref: string | null;
  readonly provider_controls_ref: string | null;
  readonly emergency_stop_ref: string | null;
  readonly granted_at: Date;
  readonly withdrawn_at: Date | null;
}

const VIEW_STATES: readonly LmsVideoRecordingViewState[] = [
  'recording',
  'stopped',
  'emergency_stopped',
  'quarantined',
  'released',
];

function viewState(row: RecordingRowView | null): LmsVideoRecordingViewState {
  if (!row) return 'off';
  const state = row.state as LmsVideoRecordingViewState;
  // An unknown stored state is never shown as active: fail to "off".
  return VIEW_STATES.includes(state) ? state : 'off';
}

function consentState(
  grant: AuthorizationRowView | null,
): LmsVideoRecordingConsentState {
  if (!grant) return 'none';
  return grant.withdrawn_at ? 'withdrawn' : 'granted';
}

export function toRecordingStateView(
  scope: RecordingLessonScope,
  recording: RecordingRowView | null,
  grant: AuthorizationRowView | null,
): LmsVideoRecordingStateResponseDto {
  const state = viewState(recording);
  return {
    lesson_id: scope.lessonId,
    recording_id: recording?.id ?? null,
    state,
    notice_active: state === 'recording',
    quarantined: state === 'quarantined',
    consent: {
      state: consentState(grant),
      authorization_id: grant?.id ?? null,
      granted_at: grant?.granted_at.toISOString() ?? null,
      withdrawn_at: grant?.withdrawn_at?.toISOString() ?? null,
    },
  };
}

/**
 * FR-004 facts for `evaluateRecordingStart`. The audience is treated as
 * containing a minor until a server-derived audience rule says otherwise
 * (BPA-IDENTITY-RELATIONSHIPS not built), so minor protection is always
 * required: never guessed away.
 */
export function recordingStartFacts(input: {
  readonly operationEnabled: boolean;
  readonly hostAuthorityCurrent: boolean;
  readonly grant: AuthorizationRowView | null;
}): RecordingAuthorizationFacts {
  const grant = input.grant;
  return {
    operationEnabled: input.operationEnabled,
    hostAuthorityCurrent: input.hostAuthorityCurrent,
    audienceHasMinor: true,
    lawful_basis_ref: grant?.lawful_basis_ref ?? null,
    notice_ref: grant?.notice_ref ?? null,
    minor_protection_ref: grant?.minor_protection_ref ?? null,
    retention_ref: grant?.retention_ref ?? null,
    caption_ref: grant?.caption_ref ?? null,
    provider_controls_ref: grant?.provider_controls_ref ?? null,
    emergency_stop_ref: grant?.emergency_stop_ref ?? null,
    withdrawn_at: grant?.withdrawn_at ?? null,
  };
}

/** A unique-index race (one active recording / one intent) is a 409. */
export function rethrowRecordingConflict(error: unknown): never {
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  ) {
    throw new ConflictException(
      'Another recording transition for this lesson won the race',
    );
  }
  throw error;
}

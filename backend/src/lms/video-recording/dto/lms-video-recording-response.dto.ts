import { ApiProperty } from '@nestjs/swagger';

export const LMS_VIDEO_RECORDING_VIEW_STATES = [
  'off',
  'recording',
  'stopped',
  'emergency_stopped',
  'quarantined',
  'released',
] as const;
export type LmsVideoRecordingViewState =
  (typeof LMS_VIDEO_RECORDING_VIEW_STATES)[number];

export const LMS_VIDEO_RECORDING_CONSENT_STATES = [
  'none',
  'granted',
  'withdrawn',
] as const;
export type LmsVideoRecordingConsentState =
  (typeof LMS_VIDEO_RECORDING_CONSENT_STATES)[number];

export class LmsVideoRecordingConsentViewDto {
  @ApiProperty({ enum: LMS_VIDEO_RECORDING_CONSENT_STATES })
  state!: LmsVideoRecordingConsentState;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  authorization_id!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  granted_at!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  withdrawn_at!: string | null;
}

/**
 * Recording state for one lesson. Opaque ids only: no storage location, no
 * provider URL and no participant identity is ever part of this view (FR-005).
 */
export class LmsVideoRecordingStateResponseDto {
  @ApiProperty({ format: 'uuid' })
  lesson_id!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  recording_id!: string | null;

  @ApiProperty({ enum: LMS_VIDEO_RECORDING_VIEW_STATES })
  state!: LmsVideoRecordingViewState;

  @ApiProperty({
    description:
      'True while recording is active: every participant surface must show the persistent recording notice.',
  })
  notice_active!: boolean;

  @ApiProperty({
    description:
      'True when accepted bytes are held in quarantine (they stay there until the publication flow releases them).',
  })
  quarantined!: boolean;

  @ApiProperty({ type: LmsVideoRecordingConsentViewDto })
  consent!: LmsVideoRecordingConsentViewDto;
}

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  ValidateIf,
} from 'class-validator';

/**
 * Opaque evidence/ref shape, identical to `isOpaqueProviderIdentity` in the
 * feature-72 policy helper: no scheme, no `//`, so a URL can never be stored.
 */
export const LMS_VIDEO_RECORDING_REF_PATTERN = /^[A-Za-z0-9_:-]{8,128}$/;
const REF_MESSAGE = 'must be an opaque reference (8-128 of A-Z a-z 0-9 _ : -)';

/** Every recording transition carries a durable intent id (Idempotency). */
export class LmsVideoRecordingIntentDto {
  @ApiProperty({
    format: 'uuid',
    description:
      'Client intent id for this transition; a replay of the same intent returns the original result.',
  })
  @IsUUID()
  intent_id!: string;
}

export class LmsVideoRecordingEmergencyStopDto extends LmsVideoRecordingIntentDto {
  @ApiProperty({
    minLength: 1,
    maxLength: 500,
    description:
      'Why the recording was stopped. Stored on the emergency-stop record only; never logged or returned.',
  })
  @IsString()
  @Length(1, 500)
  reason!: string;
}

export class LmsVideoRecordingWithdrawDto extends LmsVideoRecordingIntentDto {
  @ApiProperty({
    minLength: 1,
    maxLength: 500,
    description:
      'Why the grant is withdrawn. Stored on the grant only; never logged or returned.',
  })
  @IsString()
  @Length(1, 500)
  reason!: string;
}

/**
 * A lawful-purpose or consent grant with its notice record (FR-004). Each ref
 * is opaque evidence held elsewhere; a missing optional ref keeps recording
 * off, it never defaults to approved.
 */
export class LmsVideoRecordingConsentDto extends LmsVideoRecordingIntentDto {
  @ApiProperty({ description: 'Lawful purpose or consent evidence ref' })
  @Matches(LMS_VIDEO_RECORDING_REF_PATTERN, {
    message: `lawful_basis_ref ${REF_MESSAGE}`,
  })
  lawful_basis_ref!: string;

  @ApiProperty({ description: 'Visible participant-notice record ref' })
  @Matches(LMS_VIDEO_RECORDING_REF_PATTERN, {
    message: `notice_ref ${REF_MESSAGE}`,
  })
  notice_ref!: string;

  @ApiPropertyOptional({
    nullable: true,
    type: String,
    description: 'Minor-protection approval ref',
  })
  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @Matches(LMS_VIDEO_RECORDING_REF_PATTERN, {
    message: `minor_protection_ref ${REF_MESSAGE}`,
  })
  minor_protection_ref?: string | null;

  @ApiPropertyOptional({
    nullable: true,
    type: String,
    description: 'Retention approval ref',
  })
  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @Matches(LMS_VIDEO_RECORDING_REF_PATTERN, {
    message: `retention_ref ${REF_MESSAGE}`,
  })
  retention_ref?: string | null;

  @ApiPropertyOptional({
    nullable: true,
    type: String,
    description: 'Caption or transcript provision ref',
  })
  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @Matches(LMS_VIDEO_RECORDING_REF_PATTERN, {
    message: `caption_ref ${REF_MESSAGE}`,
  })
  caption_ref?: string | null;

  @ApiPropertyOptional({
    nullable: true,
    type: String,
    description: 'Provider recording-controls evidence ref',
  })
  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @Matches(LMS_VIDEO_RECORDING_REF_PATTERN, {
    message: `provider_controls_ref ${REF_MESSAGE}`,
  })
  provider_controls_ref?: string | null;

  @ApiPropertyOptional({
    nullable: true,
    type: String,
    description: 'Emergency-stop runbook/control evidence ref',
  })
  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @Matches(LMS_VIDEO_RECORDING_REF_PATTERN, {
    message: `emergency_stop_ref ${REF_MESSAGE}`,
  })
  emergency_stop_ref?: string | null;
}

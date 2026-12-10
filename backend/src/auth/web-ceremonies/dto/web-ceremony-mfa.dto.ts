import { ApiProperty } from '@nestjs/swagger';
import {
  IsIn,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';
import {
  ELEVATION_PURPOSES,
  RELEASE_CONTROL_ELEVATION_PURPOSE,
  type ElevationPurpose,
} from '../../web-credentials/session-elevation.policy';

/**
 * Feature 42 MFA and elevation DTOs (FR-010, FR-014). Session, principal and
 * tenant come from the BFF cookie only, never from these bodies. Under
 * forbidNonWhitelisted a client-declared `biometric`, `method`, `assertion`,
 * `user_id` or `tenant_id` field is rejected with 400, so local biometric
 * success can never be presented as a server proof.
 */
export class WebCeremonyMfaEnrollDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('4')
  intent_id!: string;
}

export class WebCeremonyMfaReplaceDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Opaque reference of the active factor to replace.',
  })
  @IsUUID('4')
  factor_ref!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID('4')
  intent_id!: string;
}

export class WebCeremonyMfaVerifyDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Opaque reference of the pending factor.',
  })
  @IsUUID('4')
  factor_ref!: string;

  @ApiProperty({ pattern: '^[0-9]{6}$', description: 'Current TOTP code.' })
  @IsString()
  @Matches(/^[0-9]{6}$/)
  code!: string;
}

export class WebCeremonyMfaEnrolmentDto {
  @ApiProperty({ format: 'uuid' })
  factor_ref!: string;

  @ApiProperty({
    description:
      'otpauth:// URI shown once for the authenticator app; never logged or stored by BrightPath.',
  })
  otpauth_uri!: string;

  @ApiProperty({ format: 'date-time' })
  expires_at!: string;
}

export class WebCeremonyMfaVerifyResultDto {
  @ApiProperty({ enum: ['ACTIVATED', 'REPLACED'] })
  status!: 'ACTIVATED' | 'REPLACED';

  @ApiProperty({
    description:
      'True when every session was revoked (replacement); sign in again.',
  })
  sessions_revoked!: boolean;
}

export class WebCeremonyElevateDto {
  @ApiProperty({ enum: ELEVATION_PURPOSES })
  @IsIn(ELEVATION_PURPOSES)
  purpose!: ElevationPurpose;

  @ApiProperty({ minLength: 1, maxLength: 1024 })
  @IsString()
  @MinLength(1)
  @MaxLength(1024)
  password!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Opaque reference of the active factor used.',
  })
  @IsUUID('4')
  factor_ref!: string;

  @ApiProperty({ pattern: '^[0-9]{6}$' })
  @IsString()
  @Matches(/^[0-9]{6}$/)
  code!: string;

  /**
   * ADR-007 Amendment 4 ruling R1: PLATFORM_RELEASE_CONTROL only, and then
   * required. The idempotency key of the ONE control operation this step-up
   * authorizes; the elevation is consumed by that operation only.
   */
  @ApiProperty({
    required: false,
    pattern: '^sha256:[0-9a-f]{64}$',
    description:
      'PLATFORM_RELEASE_CONTROL only (then required): idempotency key of the one control operation this step-up authorizes.',
  })
  @ValidateIf(
    (o: WebCeremonyElevateDto) =>
      o.purpose === RELEASE_CONTROL_ELEVATION_PURPOSE ||
      o.idempotency_key !== undefined,
  )
  @IsString()
  @Matches(/^sha256:[0-9a-f]{64}$/)
  idempotency_key?: string;

  /** ADR-007 Amendment 4 ruling R1: the evidence digest of that operation. */
  @ApiProperty({
    required: false,
    pattern: '^sha256:[0-9a-f]{64}$',
    description:
      'PLATFORM_RELEASE_CONTROL only (then required): evidence digest of the one control operation this step-up authorizes.',
  })
  @ValidateIf(
    (o: WebCeremonyElevateDto) =>
      o.purpose === RELEASE_CONTROL_ELEVATION_PURPOSE ||
      o.evidence_digest !== undefined,
  )
  @IsString()
  @Matches(/^sha256:[0-9a-f]{64}$/)
  evidence_digest?: string;
}

export class WebCeremonyElevationDto {
  @ApiProperty({ enum: ELEVATION_PURPOSES })
  purpose!: ElevationPurpose;

  @ApiProperty({
    format: 'date-time',
    description: 'End of the 15-minute window.',
  })
  expires_at!: string;
}

export class WebCeremonyMfaChallengeDto extends WebCeremonyMfaVerifyDto {}

export class WebCeremonyMfaChallengeResultDto {
  @ApiProperty({ enum: ['VERIFIED'] })
  status!: 'VERIFIED';
}

export class WebCeremonyMfaFactorDto {
  @ApiProperty({ format: 'uuid' })
  factor_ref!: string;
}

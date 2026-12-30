import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CONTROL_PLANE_PREREQUISITE_BINDINGS } from '../../../release-authority/boot-policy-v2.helper';
import { CONTROL_PLANE_V3_PREREQUISITE_BINDINGS } from '../../../release-authority/boot-policy-v3.helper';
import { CONTROL_PLANE_V4_PREREQUISITE_BINDINGS } from '../../../release-authority/boot-policy-v4.helper';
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
/**
 * INV-SEC-262: present only when this call rotated the session handle. The
 * value is bound to the new handle; the one the client held is refused from
 * now on, and before a manifest is admitted /auth/web-session/status cannot
 * re-derive it, so the rotating response carries it.
 */
const ROTATED_CSRF_TOKEN = {
  description:
    'Present only when this call rotated the session handle: the session-bound CSRF value for the new handle, ' +
    'to send as X-BP-CSRF on every later unsafe request. The previous value is refused.',
  pattern: '^[A-Za-z0-9_-]{43}$',
} as const;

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
  @ApiProperty({ enum: ['ACTIVATED', 'REPLACED', 'VERIFIED'] })
  status!: 'ACTIVATED' | 'REPLACED' | 'VERIFIED';

  @ApiProperty({
    description:
      'True when every session was revoked (replacement); sign in again.',
  })
  sessions_revoked!: boolean;

  @ApiPropertyOptional(ROTATED_CSRF_TOKEN)
  csrfToken?: string;
}

/** Validation admits known names; installed-policy admission decides authority. */
export const ELEVATION_BOUND_OPERATIONS = [
  ...new Set([
    ...Object.keys(CONTROL_PLANE_PREREQUISITE_BINDINGS),
    ...Object.keys(CONTROL_PLANE_V4_PREREQUISITE_BINDINGS).filter(
      (operation) =>
        !Object.hasOwn(CONTROL_PLANE_V3_PREREQUISITE_BINDINGS, operation),
    ),
  ]),
];

export class WebCeremonyElevateDto {
  @ApiProperty({
    required: false,
    enum: ELEVATION_BOUND_OPERATIONS,
    description:
      'Exact operation approved by this pre-profile elevation request.',
  })
  @ValidateIf((o: WebCeremonyElevateDto) => o.bound_operation !== undefined)
  @IsIn(ELEVATION_BOUND_OPERATIONS)
  bound_operation?: string;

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
   * Amendment 4 R1 / point 7: required for release control, also accepted for
   * first-school lifecycle only. Consumed by the one bound operation.
   */
  @ApiProperty({
    required: false,
    pattern: '^sha256:[0-9a-f]{64}$',
    description:
      'Required for PLATFORM_RELEASE_CONTROL; also accepted for first-school PLATFORM_TENANT_LIFECYCLE only: idempotency key of the one authorized operation.',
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
      'Required for PLATFORM_RELEASE_CONTROL; also accepted for first-school PLATFORM_TENANT_LIFECYCLE only: evidence digest of the one authorized operation.',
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

  @ApiPropertyOptional(ROTATED_CSRF_TOKEN)
  csrfToken?: string;
}

export class WebCeremonyMfaChallengeDto extends WebCeremonyMfaVerifyDto {}

export class WebCeremonyMfaChallengeResultDto {
  @ApiProperty({ enum: ['VERIFIED'] })
  status!: 'VERIFIED';

  @ApiPropertyOptional(ROTATED_CSRF_TOKEN)
  csrfToken?: string;
}

export class WebCeremonyMfaFactorDto {
  @ApiProperty({ format: 'uuid' })
  factor_ref!: string;
}

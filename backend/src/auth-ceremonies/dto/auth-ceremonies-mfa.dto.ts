import { ApiProperty } from '@nestjs/swagger';
import { IsString, Matches, MaxLength } from 'class-validator';

const INTENT_ID = /^[A-Za-z0-9._:-]{8,128}$/;
const FACTOR_ID = /^[A-Za-z0-9-]{1,64}$/;

/**
 * `factor_type` is a free string on purpose: a request for SMS or email is
 * answered with AUTH.MFA.FALLBACK_DENIED (422), not a validation error, so the
 * refusal of a weaker factor is explicit and testable (BP-BLUEPRINT-0149).
 */
export class AuthCeremoniesMfaEnrolDto {
  @ApiProperty({ example: 'totp', description: "Only 'totp' is approved" })
  @IsString()
  @MaxLength(16)
  factor_type!: string;

  @ApiProperty({ maxLength: 64 })
  @IsString()
  @MaxLength(64)
  friendly_name!: string;

  @ApiProperty({ pattern: INTENT_ID.source })
  @IsString()
  @Matches(INTENT_ID)
  intent_id!: string;
}

export class AuthCeremoniesMfaChallengeDto {
  @ApiProperty({ pattern: FACTOR_ID.source })
  @IsString()
  @Matches(FACTOR_ID)
  factor_id!: string;

  @ApiProperty({ pattern: '^[0-9]{6}$', writeOnly: true })
  @IsString()
  @Matches(/^[0-9]{6}$/)
  code!: string;

  @ApiProperty({ pattern: INTENT_ID.source })
  @IsString()
  @Matches(INTENT_ID)
  intent_id!: string;
}

export class AuthCeremoniesMfaRemoveDto {
  @ApiProperty({ pattern: FACTOR_ID.source })
  @IsString()
  @Matches(FACTOR_ID)
  factor_id!: string;

  @ApiProperty({ pattern: INTENT_ID.source })
  @IsString()
  @Matches(INTENT_ID)
  intent_id!: string;
}

export class AuthCeremoniesMfaReplaceDto extends AuthCeremoniesMfaRemoveDto {
  @ApiProperty({
    pattern: FACTOR_ID.source,
    description: 'Already verified replacement factor',
  })
  @IsString()
  @Matches(FACTOR_ID)
  replacement_factor_id!: string;
}

export class AuthCeremoniesMfaEnrolmentDto {
  @ApiProperty()
  factor_id!: string;

  @ApiProperty({ description: 'Shown once; never stored or logged' })
  otpauth_uri!: string;
}

export class AuthCeremoniesMfaResultDto {
  @ApiProperty({ enum: ['verified', 'removed', 'replaced'] })
  status!: 'verified' | 'removed' | 'replaced';

  @ApiProperty()
  reauthentication_required!: boolean;
}

/** One provider factor as the sign-in step sees it: no secret, no URI, no type. */
export class AuthCeremoniesMfaFactorDto {
  @ApiProperty()
  factor_id!: string;

  @ApiProperty({ type: String, nullable: true, maxLength: 64 })
  friendly_name!: string | null;

  @ApiProperty()
  verified!: boolean;
}

export class AuthCeremoniesMfaFactorListDto {
  @ApiProperty({ type: [AuthCeremoniesMfaFactorDto], maxItems: 10 })
  factors!: AuthCeremoniesMfaFactorDto[];
}

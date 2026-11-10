import { ApiProperty } from '@nestjs/swagger';
import {
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

const TOTP_CODE = /^\d{6}$/;

/** TOTP code from the provider-owned authenticator factor (never stored). */
export class MfaChallengeDto {
  @ApiProperty({ example: '123456' })
  @Matches(TOTP_CODE)
  code!: string;
}

/** Fresh password plus a current TOTP code (BP-SESSION-ELEVATE-001). */
export class ElevateSessionDto {
  @ApiProperty({ maxLength: 1024 })
  @IsString()
  @MinLength(1)
  @MaxLength(1024)
  password!: string;

  @ApiProperty({ example: '123456' })
  @Matches(TOTP_CODE)
  code!: string;
}

/** Removal names one provider factor; ownership is enforced by the provider. */
export class RemoveMfaFactorDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  factorId!: string;
}

/**
 * Enrolment response. The factor material is shown once: the route is never
 * replayed from the idempotency cache and a second attempt answers 409.
 */
export class EnrolledMfaFactorDto {
  @ApiProperty({ format: 'uuid' })
  factorId!: string;

  @ApiProperty({ description: 'Provider QR code (data URI); show once.' })
  qrCode!: string;

  @ApiProperty({ description: 'Provider TOTP secret; show once.' })
  secret!: string;

  @ApiProperty({ description: 'otpauth URI; show once.' })
  uri!: string;
}

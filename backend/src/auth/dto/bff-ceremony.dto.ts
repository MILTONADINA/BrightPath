import { ApiProperty } from '@nestjs/swagger';
import {
  IsEmail,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { BffWebSessionResponseDto } from './bff-web-session.dto';

/** `keyId.43 base64url characters`: the shape every ceremony token has. */
export const CEREMONY_TOKEN_PATTERN =
  /^[A-Za-z0-9_-]{1,32}\.[A-Za-z0-9_-]{43}$/;

/** INV-SEC-030: ask for a recovery link. The answer never depends on the account. */
export class BffRecoveryRequestDto {
  @ApiProperty({ maxLength: 320, example: 'teacher@school.example' })
  @IsEmail()
  @MaxLength(320)
  email!: string;
}

/** Redeem a single-use recovery or account-setup link and choose the password. */
export class BffCredentialRedemptionDto {
  @ApiProperty({
    description:
      'Single-use token from the emailed link fragment (never a path or query)',
    pattern: CEREMONY_TOKEN_PATTERN.source,
    maxLength: 76,
  })
  @IsString()
  @MaxLength(76)
  @Matches(CEREMONY_TOKEN_PATTERN)
  token!: string;

  @ApiProperty({ minLength: 1, maxLength: 200, format: 'password' })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  password!: string;
}

/** Change the password of the signed-in account after proving the current one. */
export class BffPasswordChangeDto {
  @ApiProperty({ minLength: 1, maxLength: 1024, format: 'password' })
  @IsString()
  @MinLength(1)
  @MaxLength(1024)
  currentPassword!: string;

  @ApiProperty({ minLength: 1, maxLength: 200, format: 'password' })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  newPassword!: string;
}

/** Step-up: prove the current password to record a fresh re-authentication. */
export class BffReauthDto {
  @ApiProperty({ minLength: 1, maxLength: 1024, format: 'password' })
  @IsString()
  @MinLength(1)
  @MaxLength(1024)
  password!: string;
}

export class BffAcceptedResponseDto {
  @ApiProperty({
    description:
      'Always true: the request was accepted, whether or not an account exists',
  })
  accepted!: boolean;
}

export class BffPasswordChangeResponseDto {
  @ApiProperty()
  passwordChanged!: boolean;

  @ApiProperty({
    type: BffWebSessionResponseDto,
    nullable: true,
    description:
      'The replacement session, or null when the password changed but the portal must sign in again',
  })
  session!: BffWebSessionResponseDto | null;
}

export class BffReauthResponseDto {
  @ApiProperty({ format: 'date-time' })
  reauthenticatedAt!: string;

  @ApiProperty({
    description:
      'Seconds the fresh re-authentication satisfies gated operations',
  })
  validForSeconds!: number;
}

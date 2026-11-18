import { ApiProperty } from '@nestjs/swagger';
import {
  IsEmail,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import {
  IDENTITY_OPAQUE_MESSAGE,
  LINK_COMPLETED_MESSAGE,
} from '../ceremony-catalogue';

/**
 * Feature 42 recovery/setup DTOs. Validated with whitelist +
 * forbidNonWhitelisted: any extra field (an account hint, a redirect, a
 * client "assertion") is a 400 before the handler runs. Responses never echo
 * an email, token, user id or provider payload.
 */
export class WebCeremonyRecoveryStartDto {
  @ApiProperty({ maxLength: 320, format: 'email' })
  @IsEmail()
  @MaxLength(320)
  email!: string;
}

export class WebCeremonyLinkCompleteDto {
  @ApiProperty({
    description: 'Single-use link token from the emailed link fragment.',
    minLength: 43,
    maxLength: 43,
    pattern: '^[A-Za-z0-9_-]{43}$',
  })
  @IsString()
  @Matches(/^[A-Za-z0-9_-]{43}$/)
  token!: string;

  @ApiProperty({ minLength: 12, maxLength: 1024 })
  @IsString()
  @MinLength(12)
  @MaxLength(1024)
  new_password!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Client intent; a replay of the completed intent returns the first outcome.',
  })
  @IsUUID('4')
  intent_id!: string;
}

/** Uniform 202 body for every recovery start, whatever the input. */
export class WebCeremonyAcceptedDto {
  @ApiProperty({ example: IDENTITY_OPAQUE_MESSAGE })
  message!: string;
}

export class WebCeremonyCompletedDto {
  @ApiProperty({ example: LINK_COMPLETED_MESSAGE })
  message!: string;
}

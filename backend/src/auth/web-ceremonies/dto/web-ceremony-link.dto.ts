import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
  ValidateIf,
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

/** A ceremony link token (43 base64url) or an invitation token (64 hex). */
const LINK_OR_INVITATION_TOKEN = /^(?:[A-Za-z0-9_-]{43}|[0-9a-f]{64})$/;
/** The invitation token an ACCOUNT_SETUP link carries (feature 21). */
const INVITATION_TOKEN = /^[0-9a-f]{64}$/;

export class WebCeremonyLinkCompleteDto {
  @ApiProperty({
    description:
      'Single-use token from the emailed link fragment: the ceremony link token, or the invitation token an account-setup link carries.',
    minLength: 43,
    maxLength: 64,
    pattern: '^(?:[A-Za-z0-9_-]{43}|[0-9a-f]{64})$',
  })
  @IsString()
  @Matches(LINK_OR_INVITATION_TOKEN)
  token!: string;

  /**
   * OWNER-INVITE-001: the address the invitation was delivered to. The setup
   * step verifies it against the invitation's contact digest before it creates
   * anything; required only with an invitation token (the portal always sends
   * the address the invitee typed).
   */
  @ApiPropertyOptional({
    description:
      'Address the invitation was delivered to (required with an invitation token)',
    maxLength: 320,
    format: 'email',
  })
  @ValidateIf((dto: WebCeremonyLinkCompleteDto) =>
    INVITATION_TOKEN.test(dto.token),
  )
  @IsEmail({ allow_display_name: false })
  @MaxLength(320)
  contact_email?: string;

  @ApiProperty({ minLength: 12, maxLength: 1024 })
  @IsString()
  @MinLength(12)
  @MaxLength(1024)
  new_password!: string;

  @ApiProperty({
    format: 'uuid',
    description:
      'Client intent; a replay of the completed intent returns the first outcome.',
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

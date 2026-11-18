import { ApiProperty } from '@nestjs/swagger';
import {
  IsEmail,
  IsNotEmpty,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

const INTENT_ID = /^[A-Za-z0-9._:-]{8,128}$/;
const TOKEN = /^[A-Za-z0-9_-]{43}$/;

export class AuthCeremoniesRequestRecoveryDto {
  @ApiProperty({ maxLength: 254, description: 'Mailbox to receive the link' })
  @IsEmail()
  @MaxLength(254)
  email!: string;
}

/**
 * Completion of a recovery or initial-setup link. The password is passed to the
 * provider verbatim: no trimming, normalization, truncation or composition rule
 * is applied here (FR-002, BP-BLUEPRINT-0145); length bounds only stop absurd
 * payloads and the provider policy is authoritative.
 */
export class AuthCeremoniesCompleteLinkDto {
  @ApiProperty({ description: 'Single-use link token from the mailbox' })
  @IsString()
  @Matches(TOKEN)
  token!: string;

  @ApiProperty({ minLength: 1, maxLength: 1024, writeOnly: true })
  @IsString()
  @IsNotEmpty()
  @MinLength(1)
  @MaxLength(1024)
  new_password!: string;

  @ApiProperty({
    pattern: INTENT_ID.source,
    description: 'Stable client intent id; a lost response is replayed with it',
  })
  @IsString()
  @Matches(INTENT_ID)
  intent_id!: string;
}

export class AuthCeremoniesRecoveryAcceptedDto {
  @ApiProperty({
    description: 'Always true; identical whether or not an account exists',
  })
  accepted!: boolean;
}

export class AuthCeremoniesLinkCompletedDto {
  @ApiProperty({ enum: ['completed'] })
  status!: 'completed';

  @ApiProperty({ description: 'Every session was ended; sign in again' })
  reauthentication_required!: boolean;
}

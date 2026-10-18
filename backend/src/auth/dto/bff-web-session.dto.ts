import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

/** Email/password ceremony body. Other ceremonies have their own contracts. */
export class BffPasswordLoginDto {
  @ApiProperty({ maxLength: 320, example: 'teacher@school.example' })
  @IsEmail()
  @MaxLength(320)
  email!: string;

  @ApiProperty({ minLength: 1, maxLength: 1024, format: 'password' })
  @IsString()
  @MinLength(1)
  @MaxLength(1024)
  password!: string;
}

/**
 * Allowlisted browser projection of the canonical backend principal. It never
 * carries provider tokens, session handles, raw claims or provider metadata.
 */
export class BffWebPrincipalDto {
  @ApiProperty({ format: 'uuid' })
  userId!: string;

  @ApiProperty({ nullable: true, type: String })
  email!: string | null;

  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  tenantId!: string | null;

  @ApiProperty({ enum: ['identity', 'tenant'] })
  scope!: 'identity' | 'tenant';

  @ApiProperty({ description: 'Forced password change is pending' })
  mustChangePassword!: boolean;

  @ApiProperty({
    format: 'date-time',
    nullable: true,
    type: String,
    description:
      "Instant the identity provider confirmed the account's email, read from its account row; null while unconfirmed",
  })
  emailConfirmedAt!: string | null;
}

export class BffWebSessionResponseDto {
  @ApiProperty({ type: BffWebPrincipalDto })
  principal!: BffWebPrincipalDto;

  @ApiProperty({
    description:
      'Session-bound value for the X-BP-CSRF header on unsafe requests. Keep in memory only.',
    pattern: '^[A-Za-z0-9_-]{43}$',
  })
  csrfToken!: string;

  @ApiProperty({
    format: 'date-time',
    description: 'Verified provider access expiry; refresh before it',
  })
  accessExpiresAt!: string;

  @ApiProperty({ format: 'date-time', description: 'Idle expiry' })
  idleExpiresAt!: string;

  @ApiProperty({ format: 'date-time', description: 'Absolute expiry' })
  expiresAt!: string;
}

export class BffCsrfResponseDto {
  @ApiProperty({ pattern: '^[A-Za-z0-9_-]{43}$' })
  csrfToken!: string;
}

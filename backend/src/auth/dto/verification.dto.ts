import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, IsUUID, Length, MaxLength } from 'class-validator';

/**
 * DTOs for the pre-tenant email verification-code flow
 * (POST /auth/verification/{generate,resend,verify}).
 *
 * `userId` is accepted because the portal signup client sends it (and the
 * global whitelist ValidationPipe runs with forbidNonWhitelisted, which would
 * otherwise 400 the payload), but the backend never trusts or persists it: the
 * verification_codes store does not trust this id. It is validated as a
 * bounded string because the signup client may not have a persisted user yet.
 */
export class GenerateVerificationDto {
  @ApiProperty({ description: 'Signup client id (accepted, not persisted)' })
  @IsString()
  @MaxLength(255)
  userId!: string;

  @ApiProperty({ description: 'Email address to verify' })
  @IsEmail()
  @MaxLength(255)
  email!: string;
}

/** Existing opaque challenge required for resend and verification. */
export class ResendVerificationDto extends GenerateVerificationDto {
  @ApiProperty({
    description: 'Opaque verification challenge returned by generate',
    format: 'uuid',
  })
  @IsUUID('4')
  challengeId!: string;
}

/** Body for POST /auth/verification/verify — adds the 6-digit code. */
export class VerifyVerificationDto extends ResendVerificationDto {
  @ApiProperty({
    description: 'The 6-digit code the user received',
    example: '123456',
  })
  @IsString()
  @Length(6, 6)
  code!: string;
}

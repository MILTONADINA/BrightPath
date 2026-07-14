import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, Length, MaxLength } from 'class-validator';

/**
 * DTOs for the pre-tenant email verification-code flow
 * (POST /auth/verification/{generate,resend,verify}).
 *
 * `userId` is accepted because the portal signup client sends it (and the
 * global whitelist ValidationPipe runs with forbidNonWhitelisted, which would
 * otherwise 400 the payload), but the backend never trusts or persists it: the
 * verification_codes store is keyed solely by the email `identifier`. It is
 * validated as a bounded string rather than a UUID because the signup client
 * may pass a not-yet-persisted client id at this pre-account stage.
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

/** Body for POST /auth/verification/resend — identical shape to generate. */
export class ResendVerificationDto extends GenerateVerificationDto {}

/** Body for POST /auth/verification/verify — adds the 6-digit code. */
export class VerifyVerificationDto extends GenerateVerificationDto {
  @ApiProperty({
    description: 'The 6-digit code the user received',
    example: '123456',
  })
  @IsString()
  @Length(6, 6)
  code!: string;
}

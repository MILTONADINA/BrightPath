import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

/** Portal password login. Credentials go to NestJS only; never echoed back. */
export class BffLoginDto {
  @ApiProperty({ maxLength: 320 })
  @IsEmail()
  @MaxLength(320)
  email!: string;

  /**
   * FR-002: passed to the provider exactly as received. No Transform, trim,
   * normalization or composition rule: paste and Unicode survive unchanged.
   * MaxLength only REJECTS an oversized body (never truncates); the provider
   * password policy is authoritative for every other length boundary.
   */
  @ApiProperty({ maxLength: 1024, format: 'password', writeOnly: true })
  @IsString()
  @MinLength(1)
  @MaxLength(1024)
  password!: string;
}

export class BffPrincipalDto {
  @ApiProperty({ format: 'uuid' })
  userId!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  tenantId!: string | null;

  @ApiProperty()
  role!: string;

  @ApiProperty()
  mustChangePassword!: boolean;
}

/** Browser-safe projection. Carries no provider token and no handle. */
export class BffSessionStatusDto {
  @ApiProperty({ type: BffPrincipalDto })
  principal!: BffPrincipalDto;

  @ApiProperty({
    description: 'Session-bound CSRF value for unsafe requests (X-BP-CSRF).',
  })
  csrfToken!: string;
}

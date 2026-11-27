import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

/**
 * Feature 82 FR-010: the provider login-attempt callback body. Deliberately our
 * own shape (not an assumed provider schema); the contract helper validates it
 * with whitelist + forbidNonWhitelisted BEFORE any effect, so an unexpected
 * provider field is a typed AUTH.CALLBACK.INPUT_INVALID rejection rather than a
 * silently accepted payload.
 */
export class LoginAttemptHookDto {
  /** auth.users id of the account the attempt was made against. */
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  user_id!: string;

  /** Whether the credential check succeeded. */
  @ApiProperty()
  @IsBoolean()
  success!: boolean;

  @ApiPropertyOptional({ maxLength: 64, nullable: false })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  ip_address?: string;
}

/** Feature-prefixed alias required by the DTO naming rule. */
export { LoginAttemptHookDto as SecurityPrincipalThreatLoginAttemptHookDto };

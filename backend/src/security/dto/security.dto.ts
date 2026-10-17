import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsUUID,
  MaxLength,
  IsIn,
  IsInt,
  Min,
  Max,
} from 'class-validator';
import { Type } from 'class-transformer';

export class SessionPageQueryDto {
  @ApiPropertyOptional({
    description: 'Last session ID from the prior page',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID('4')
  cursor?: string;

  @ApiPropertyOptional({
    type: 'integer',
    minimum: 1,
    maximum: 100,
    default: 100,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class SessionListItemDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  user_id!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  tenant_id!: string | null;

  @ApiProperty({ type: String, nullable: true })
  ip_address!: string | null;

  @ApiProperty({ type: String, nullable: true })
  user_agent!: string | null;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    nullable: true,
  })
  device_info!: Record<string, unknown> | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  started_at!: Date | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  last_active_at!: Date | null;

  @ApiProperty({ format: 'date-time' })
  expires_at!: Date;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  ended_at!: Date | null;

  @ApiProperty({ type: Boolean, nullable: true })
  is_active!: boolean | null;
}

export class SessionPageInfoDto {
  @ApiProperty()
  hasMore!: boolean;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  nextCursor!: string | null;
}

export class SessionPageResponseDto {
  @ApiProperty({ type: [SessionListItemDto] })
  items!: SessionListItemDto[];

  @ApiProperty({ type: SessionPageInfoDto })
  pageInfo!: SessionPageInfoDto;
}

export class SessionWithDetailsDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  user_id!: string;

  @ApiProperty()
  ip_address!: string;

  @ApiProperty()
  user_agent!: string;

  @ApiProperty({ enum: ['desktop', 'mobile', 'tablet', 'unknown'] })
  device_type!: 'desktop' | 'mobile' | 'tablet' | 'unknown';

  @ApiPropertyOptional()
  location?: string;

  @ApiProperty()
  is_current!: boolean;

  @ApiProperty({ format: 'date-time' })
  created_at!: string;

  @ApiProperty({ format: 'date-time' })
  last_active_at!: string;

  @ApiProperty({ format: 'date-time' })
  expires_at!: string;

  @ApiPropertyOptional()
  user_name?: string;

  @ApiPropertyOptional()
  user_email?: string;

  @ApiPropertyOptional()
  tenant_name?: string;
}

export class TerminateOtherSessionsDto {
  @ApiProperty({ description: 'Current session ID to keep alive' })
  @IsUUID('4')
  currentSessionId!: string;
}

export class LogSecurityEventDto {
  // NOTE: tenant_id is intentionally NOT accepted from the client. It is
  // derived server-side from the authenticated caller's JWT to prevent forged
  // cross-tenant audit entries. Any tenant_id sent in the body is ignored.

  @ApiPropertyOptional({
    description:
      'User ID associated with the event. When supplied and different from ' +
      'the caller, it MUST resolve to a live profile in the caller’s tenant ' +
      '(enforced server-side: a 400 is returned otherwise). Defaults to the ' +
      'authenticated caller when omitted.',
  })
  @IsOptional()
  @IsUUID('4')
  user_id?: string;

  @ApiProperty({ description: 'Type of security event' })
  @IsString()
  @MaxLength(255)
  event_type!: string;

  @ApiPropertyOptional({
    description: 'Severity level',
    enum: ['low', 'medium', 'high', 'critical'],
  })
  @IsOptional()
  @IsString()
  @IsIn(['low', 'medium', 'high', 'critical'])
  severity?: string;

  @ApiProperty({ description: 'Human-readable description of the event' })
  @IsString()
  @MaxLength(2000)
  description!: string;
}

export class EnableMfaDto {
  @ApiProperty({ description: 'MFA method', enum: ['totp'], default: 'totp' })
  @IsString()
  @IsIn(['totp'])
  method!: string;
}

export class VerifyMfaDto {
  @ApiProperty({
    description:
      'TOTP code from the authenticator app, OR a single-use backup recovery code',
  })
  @IsString()
  @MaxLength(20)
  code!: string;
}

export class EnableMfaResponseDto {
  @ApiProperty({ description: 'TOTP shared secret (Base32)' })
  secret!: string;

  @ApiProperty({ description: 'otpauth QR code as a data URL' })
  qrCode!: string;

  @ApiProperty({
    description:
      'Single-use recovery codes, shown ONCE. The user must save these — they ' +
      'cannot be retrieved again. Only their hashes are stored server-side.',
    type: [String],
  })
  backupCodes!: string[];

  @ApiProperty({ description: 'Human-readable setup instructions' })
  message!: string;
}

export class VerifyMfaResponseDto {
  @ApiProperty({ description: 'Whether the supplied code was accepted' })
  valid!: boolean;

  @ApiPropertyOptional({
    description: 'Set to "backup_code" when a recovery code (not TOTP) matched',
  })
  method?: string;

  @ApiPropertyOptional({
    description: 'Remaining unused backup codes after a backup-code match',
  })
  backupCodesRemaining?: number;

  @ApiPropertyOptional({ description: 'Diagnostic message when not valid' })
  message?: string;
}

export class RegenerateBackupCodesResponseDto {
  @ApiProperty({
    description:
      'A fresh set of single-use recovery codes. All previous codes are ' +
      'invalidated. Shown ONCE — only hashes are stored server-side.',
    type: [String],
  })
  backupCodes!: string[];

  @ApiProperty({ description: 'Human-readable instructions' })
  message!: string;
}

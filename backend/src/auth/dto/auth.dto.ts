import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsUUID,
  IsNumber,
  IsInt,
  IsBoolean,
  MaxLength,
  Min,
  Max,
  Matches,
  IsISO8601,
  IsBooleanString,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CheckPermissionDto {
  @ApiPropertyOptional({
    description: 'User ID to check (defaults to current user)',
  })
  @IsOptional()
  @IsUUID('4')
  userId?: string;

  @ApiProperty({ description: 'Action to check permission for' })
  @IsString()
  @MaxLength(255)
  action!: string;

  @ApiPropertyOptional({ description: 'Entity type for the permission check' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  entityType?: string;

  @ApiPropertyOptional({ description: 'Entity ID for the permission check' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  entityId?: string;
}

export class DevAssignRoleDto {
  @ApiPropertyOptional({
    description: 'Role to assign (defaults to admin)',
    default: 'admin',
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  role?: string;
}

export class SetUsernameDto {
  @ApiPropertyOptional({
    description: 'User ID to set username for (defaults to current user)',
  })
  @IsOptional()
  @IsUUID('4')
  userId?: string;

  @ApiProperty({ description: 'Username to set' })
  @IsString()
  @Matches(/^[a-zA-Z0-9_]{3,20}$/, {
    message: 'Username must be 3-20 characters, alphanumeric or underscore',
  })
  username!: string;
}

export class ValidateUsernameDto {
  @ApiProperty({ description: 'Username to validate' })
  @IsString()
  @Matches(/^[a-zA-Z0-9_]{3,20}$/, {
    message: 'Username must be 3-20 characters, alphanumeric or underscore',
  })
  @MaxLength(20)
  username!: string;

  @ApiPropertyOptional({
    description:
      'Legacy client field; availability is scoped by the signed tenant context',
  })
  @IsOptional()
  @IsUUID('4')
  tenantId?: string;
}

export class LookupEmailByUsernameDto {
  @ApiProperty({ description: 'Username to look up' })
  @IsString()
  @MaxLength(255)
  username!: string;

  @ApiPropertyOptional({
    description:
      'Legacy client field; public lookup resolves only globally unambiguous usernames',
  })
  @IsOptional()
  @IsUUID('4')
  tenantId?: string;
}

export class UpdateSessionSettingsDto {
  @ApiPropertyOptional({ description: 'Session timeout in minutes' })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(10080)
  session_timeout_minutes?: number;

  @ApiPropertyOptional({ description: 'Maximum concurrent sessions allowed' })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(100)
  max_concurrent_sessions?: number;

  @ApiPropertyOptional({ description: 'Whether to require 2FA' })
  @IsOptional()
  @IsBoolean()
  require_2fa?: boolean;

  // Portal SecuritySettingsTab fields (SessionSettings/DEFAULT_SETTINGS).
  // Whitelisted so the PATCH blob persists instead of tripping
  // forbidNonWhitelisted -> 400 (idle timeout never persisted before).
  @ApiPropertyOptional({ description: 'Idle timeout in minutes (5-120)' })
  @IsOptional()
  @IsInt()
  @Min(5)
  @Max(120)
  idle_timeout_minutes?: number;

  @ApiPropertyOptional({
    description: 'Absolute session timeout in hours (1-168)',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(168)
  absolute_timeout_hours?: number;

  @ApiPropertyOptional({ description: 'Remember-me duration in days (1-90)' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(90)
  remember_me_days?: number;

  @ApiPropertyOptional({
    description: 'Days before requiring 2FA re-verification (1-365)',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(365)
  require_2fa_after_days?: number;
}

export class StartImpersonationDto {
  @ApiProperty({ description: 'ID of the user to impersonate' })
  @IsUUID('4')
  targetUserId!: string;

  @ApiProperty({ description: 'Reason for impersonation' })
  @IsString()
  @MaxLength(2000)
  reason!: string;

  @ApiProperty({
    description:
      'Client intent id (UUID v4); equals the Idempotency-Key header and is reused on retry (feature 82 FR-011)',
    format: 'uuid',
    nullable: false,
  })
  @IsUUID('4')
  intent_id!: string;
}

export class LogImpersonationActionDto {
  @ApiProperty({ description: 'Action performed during impersonation' })
  @IsString()
  @MaxLength(255)
  action!: string;

  @ApiPropertyOptional({ description: 'Additional details about the action' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  details?: string;
}

export class ImpersonationLogsQueryDto {
  @ApiPropertyOptional({ description: 'Last session UUID from the prior page' })
  @IsOptional()
  @IsUUID('4')
  cursor?: string;

  @ApiPropertyOptional({
    description: 'Filter sessions started on/after this ISO date',
  })
  @IsOptional()
  @IsISO8601()
  startDate?: string;

  @ApiPropertyOptional({
    description: 'Filter sessions started on/before this ISO date',
  })
  @IsOptional()
  @IsISO8601()
  endDate?: string;

  @ApiPropertyOptional({
    description: 'Filter by impersonator (admin) user id',
  })
  @IsOptional()
  @IsUUID('4')
  impersonatorId?: string;

  @ApiPropertyOptional({
    description: 'Filter by impersonated (target) user id',
  })
  @IsOptional()
  @IsUUID('4')
  impersonatedId?: string;

  @ApiPropertyOptional({ description: 'Only active (not yet ended) sessions' })
  @IsOptional()
  @IsBooleanString()
  isActive?: string;

  @ApiPropertyOptional({ description: 'Page size (1-100)' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class ImpersonationStatsQueryDto {
  @ApiPropertyOptional({
    description: 'Window in days to aggregate over (1-365)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(365)
  periodDays?: number;
}

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsUUID,
  IsEnum,
  IsDateString,
  IsObject,
} from 'class-validator';

/**
 * Access levels a tenant/school may be granted on a shared resource.
 * Mapped onto resource_permissions.permission.
 */
export enum ResourceAccessLevel {
  VIEW = 'view',
  DOWNLOAD = 'download',
  EDIT = 'edit',
  ADMIN = 'admin',
}

export class GrantResourcePermissionDto {
  @ApiProperty({ description: 'Target shared resource ID', format: 'uuid' })
  @IsUUID()
  resource_id!: string;

  @ApiProperty({
    enum: ResourceAccessLevel,
    description: 'Access level granted',
  })
  @IsEnum(ResourceAccessLevel)
  access_level!: ResourceAccessLevel;

  @ApiPropertyOptional({
    description: 'Grant to a specific user (else tenant-wide)',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  user_id?: string;

  @ApiPropertyOptional({
    description: 'Restrict the grant to a school',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  school_id?: string;

  @ApiPropertyOptional({ description: 'Expiry timestamp (ISO 8601)' })
  @IsOptional()
  @IsDateString()
  expires_at?: string;
}

export class LogResourceUsageDto {
  @ApiPropertyOptional({
    description: 'Action performed (e.g. view, download)',
  })
  @IsOptional()
  @IsString()
  action?: string;

  @ApiPropertyOptional({ description: 'Free-form telemetry metadata' })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}

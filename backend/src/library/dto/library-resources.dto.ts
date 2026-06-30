import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsString,
  IsOptional,
  IsUUID,
  IsEnum,
  IsDateString,
  IsObject,
  IsArray,
  IsBoolean,
  IsInt,
  Min,
  Max,
  MaxLength,
  ArrayMaxSize,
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

export class CreateSharedResourceDto {
  @ApiProperty({ description: 'Resource title' })
  @IsString()
  @MaxLength(200)
  title!: string;

  @ApiPropertyOptional({
    description: 'Resource type (e.g. course_material, assessment)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  resource_type?: string;

  @ApiPropertyOptional({ description: 'Free-text description' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional({ description: 'Structured resource content' })
  @IsOptional()
  @IsObject()
  content?: Record<string, unknown>;

  @ApiPropertyOptional({
    description: 'Storage object paths for attached files',
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  file_paths?: string[];

  @ApiPropertyOptional({ description: 'Search tags', type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @IsString({ each: true })
  tags?: string[];

  @ApiPropertyOptional({ description: 'Publish immediately', default: false })
  @IsOptional()
  @IsBoolean()
  is_published?: boolean;

  @ApiPropertyOptional({ description: 'Owning school', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  school_id?: string;

  @ApiPropertyOptional({ description: 'Owning organization', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  organization_id?: string;
}

export class ListSharedResourcesQueryDto {
  @ApiPropertyOptional({ description: 'Filter by resource type' })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  resource_type?: string;

  @ApiPropertyOptional({
    description: 'Max rows to return (1-100)',
    default: 100,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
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

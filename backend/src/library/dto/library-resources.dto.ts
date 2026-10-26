import { LibraryPageQueryDto } from './library-list-query.dto';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsUUID,
  IsEnum,
  IsDateString,
  IsArray,
  IsBoolean,
  IsIn,
  Matches,
  MaxLength,
  ArrayMaxSize,
} from 'class-validator';
import { IsBoundedJsonObject } from './bounded-json.decorator';
import {
  IsRealIsoDatePart,
  MAX_ISO_DATE_TIME_LENGTH,
} from './library-calendar-day.validator';

const CONTENT_BOUNDS = { maxBytes: 65536, maxDepth: 6, maxKeys: 500 } as const;
const METADATA_BOUNDS = { maxBytes: 4096, maxDepth: 4, maxKeys: 50 } as const;
const FILE_PATH_MAX = 512;
const TAG_MAX = 60;
/** Relative path: no leading '/', no '.'/'..' segments, no backslash/control chars. */
const FILE_PATH_PATTERN = /^(?!\/)(?!.*(?:^|\/)\.\.?(?:\/|$))[^\\\p{Cc}]+$/u;

/**
 * Allow-list of telemetry actions the library usage endpoint may record.
 * MUST NOT include the reserved AI-ledger action ('ai_invocation'): those rows
 * feed the per-tenant paid-AI daily-limit counter, so a client-writable library
 * action colliding with it would let a caller poison that counter (paid-feature
 * DoS). Keeps library telemetry and the AI ledger disjoint at the boundary.
 */
export const RESOURCE_USAGE_ACTIONS = [
  'view',
  'download',
  'preview',
  'open',
  'print',
  'share',
  'copy',
] as const;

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

  // NOTE: no school_id — resource_permissions has no such column and the
  // service discards it, so advertising a school-scoped grant here would imply
  // an authorization scope that does nothing. Add a real column + persistence
  // before reintroducing it.

  @ApiPropertyOptional({
    description: 'Expiry timestamp (ISO 8601)',
    format: 'date-time',
    maxLength: MAX_ISO_DATE_TIME_LENGTH,
  })
  @IsOptional()
  @IsDateString()
  @IsRealIsoDatePart()
  expires_at?: string;
}

export class CreateSharedResourceDto {
  @ApiProperty({ description: 'Resource title', maxLength: 200 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title!: string;

  @ApiPropertyOptional({
    description: 'Resource type (e.g. course_material, assessment)',
    maxLength: 60,
  })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  resource_type?: string;

  @ApiPropertyOptional({
    description: 'Free-text description',
    maxLength: 2000,
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional({
    description: `Structured resource content (max ${CONTENT_BOUNDS.maxBytes} bytes, depth ${CONTENT_BOUNDS.maxDepth}, ${CONTENT_BOUNDS.maxKeys} entries)`,
    type: 'object',
    additionalProperties: true,
  })
  @IsOptional()
  @IsBoundedJsonObject(CONTENT_BOUNDS)
  content?: Record<string, unknown>;

  @ApiPropertyOptional({
    description:
      'Relative storage object paths for attached files (no leading slash, no "." or ".." segments, no backslashes or control characters)',
    type: [String],
    maxItems: 50,
    items: { type: 'string', maxLength: FILE_PATH_MAX },
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  @MaxLength(FILE_PATH_MAX, { each: true })
  @Matches(FILE_PATH_PATTERN, { each: true })
  file_paths?: string[];

  @ApiPropertyOptional({
    description: 'Search tags',
    type: [String],
    maxItems: 30,
    items: { type: 'string', maxLength: TAG_MAX },
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @IsString({ each: true })
  @MaxLength(TAG_MAX, { each: true })
  tags?: string[];

  @ApiPropertyOptional({ description: 'Publish immediately', default: false })
  @IsOptional()
  @IsBoolean()
  is_published?: boolean;

  @ApiPropertyOptional({
    description:
      'Owning organization. Omitting it creates tenant-wide content, which only a tenant-wide role may do: a school-scoped caller that omits it receives 403.',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  organization_id?: string;
}

export class ListSharedResourcesQueryDto extends LibraryPageQueryDto {
  @ApiPropertyOptional({
    description: 'Filter by resource type',
    maxLength: 60,
  })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  resource_type?: string;
}

export class LogResourceUsageDto {
  @ApiPropertyOptional({
    description: 'Action performed',
    enum: RESOURCE_USAGE_ACTIONS,
  })
  @IsOptional()
  @IsIn(RESOURCE_USAGE_ACTIONS)
  action?: string;

  @ApiPropertyOptional({
    description: `Free-form telemetry metadata (max ${METADATA_BOUNDS.maxBytes} bytes, depth ${METADATA_BOUNDS.maxDepth}, ${METADATA_BOUNDS.maxKeys} entries)`,
    type: 'object',
    additionalProperties: true,
  })
  @IsOptional()
  @IsBoundedJsonObject(METADATA_BOUNDS)
  metadata?: Record<string, unknown>;
}

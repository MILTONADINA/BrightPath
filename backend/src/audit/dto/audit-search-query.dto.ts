import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { queryInt } from '../../common/dto/query-int.transform';

/**
 * Validated filters for GET /audit-logs. Keyset pagination only: `after` is the
 * opaque cursor from the previous page, so a page never shifts when rows are
 * written in between. Unknown keys are refused by the global validation pipe.
 */
export class AuditSearchQueryDto {
  @ApiPropertyOptional({
    description: 'Page size (1-100, default 50)',
    type: 'integer',
    default: 50,
    minimum: 1,
    maximum: 100,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  @Transform(({ value }) => queryInt(value))
  limit?: number = 50;

  @ApiPropertyOptional({
    description:
      'Opaque cursor returned as meta.nextCursor by the previous page',
  })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  after?: string;

  @ApiPropertyOptional({
    description: 'Earliest created_at (inclusive), ISO 8601',
  })
  @IsOptional()
  @IsDateString()
  created_from?: string;

  @ApiPropertyOptional({
    description: 'Latest created_at (exclusive), ISO 8601',
  })
  @IsOptional()
  @IsDateString()
  created_to?: string;

  @ApiPropertyOptional({
    description: 'Acting user id (actor)',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  actor_id?: string;

  @ApiPropertyOptional({
    description: 'Exact action, e.g. UPDATE',
    maxLength: 255,
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  action?: string;

  @ApiPropertyOptional({
    description: 'Exact resource_type (entity)',
    maxLength: 100,
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  entity_type?: string;

  @ApiPropertyOptional({ description: 'Resource id (entity)', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  entity_id?: string;

  @ApiPropertyOptional({
    description:
      'School to search. Required for school administrators when they hold more than one school; must be a school they hold a role in. Ignored for the platform operator.',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  school_id?: string;

  @ApiPropertyOptional({
    description:
      'Tenant to search. Platform operator only; ignored for school administrators.',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  tenant_id?: string;
}

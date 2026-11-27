import { IsOptional, IsString, MaxLength } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';

/**
 * Query filters for GET /platform/audit-logs/search. All fields are optional;
 * an empty filter set returns the most recent audit entries.
 */
export class SearchAuditLogsDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Filter by audit action',
    maxLength: 255,
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  action?: string;

  @ApiPropertyOptional({
    description: 'Filter by entity/resource type',
    maxLength: 64,
  })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  entity_type?: string;

  @ApiPropertyOptional({ description: 'Filter by tenant id', maxLength: 64 })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  tenant_id?: string;

  @ApiPropertyOptional({
    description: 'Filter by acting user id',
    maxLength: 64,
  })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  user_id?: string;

  @ApiPropertyOptional({
    description: 'Filter from date (ISO 8601)',
    maxLength: 64,
  })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  dateFrom?: string;

  @ApiPropertyOptional({
    description: 'Filter to date (ISO 8601)',
    maxLength: 64,
  })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  dateTo?: string;

  @ApiPropertyOptional({
    description: 'Free-text search across action/entity',
    maxLength: 255,
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  search?: string;
}

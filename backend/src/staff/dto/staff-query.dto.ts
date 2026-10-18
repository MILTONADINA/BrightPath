import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsIn, IsUUID, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';

/**
 * Staff list query. Extends pagination with the staff-specific filters so a
 * call like `?isTeachingStaff=true` validates cleanly — binding the whole query
 * to PaginationQueryDto alone rejects these as non-whitelisted (400).
 */
export class StaffQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Free-text search over staff' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  search?: string;

  @ApiPropertyOptional({
    description: 'Filter teaching staff',
    enum: ['true', 'false'],
  })
  @IsOptional()
  @IsIn(['true', 'false'])
  isTeachingStaff?: string;
}

export class StaffStatsQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  organizationId?: string;
}

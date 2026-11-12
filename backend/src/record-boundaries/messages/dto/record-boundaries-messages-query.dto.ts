import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';
import { RECORD_BOUNDARY_PAGE_MAX } from '../../record-boundary-common.helper';

/** Keyset page: default 25, at most 100 rows (cross-spec convention). */
export class RecordBoundariesMessagePageQueryDto {
  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Opaque cursor returned as next_cursor by the previous page',
  })
  @IsOptional()
  @IsUUID()
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(RECORD_BOUNDARY_PAGE_MAX)
  limit?: number;
}

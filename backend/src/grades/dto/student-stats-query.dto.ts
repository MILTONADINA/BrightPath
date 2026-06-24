import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';

/** Optional term filter for the per-student stats card. */
export class StudentStatsQueryDto {
  @ApiPropertyOptional({ description: 'Filter by term', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  termId?: string;
}

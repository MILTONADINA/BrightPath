import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';
import { queryInt } from '../../common/dto/query-int.transform';

/**
 * Bounded page for student-scoped record lists (certificates, achievements,
 * transcript history). INV-TRUTH-004: a capped list must say it is capped, so
 * callers page with `cursor` until `meta.hasMore` is false.
 */
export class StudentRecordPageQueryDto {
  @ApiPropertyOptional({
    description: 'Rows per page (default 100)',
    type: 'integer',
    minimum: 1,
    maximum: 100,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  @Transform(({ value }) => queryInt(value))
  limit?: number;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Continuation: meta.nextCursor of the previous page',
  })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}

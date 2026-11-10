import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsIn, IsInt, IsUUID, Max, Min } from 'class-validator';
import {
  CACHEABLE_VIEW_KEYS,
  type CacheableViewKey,
} from '../university-exam-view-cache.helper';

/** POST /university/exams/view-cache-policies (FR-021). */
export class RecordViewCachePolicyDto {
  @ApiProperty({ enum: CACHEABLE_VIEW_KEYS })
  @IsIn(CACHEABLE_VIEW_KEYS)
  view_key!: CacheableViewKey;

  @ApiProperty({
    description:
      'Latest policy version for this view the caller read (0 when none); a stale value is refused',
    minimum: 0,
  })
  @IsInt()
  @Min(0)
  @Max(100000)
  expected_version!: number;

  @ApiProperty({ description: 'Whether this view may be cached at all' })
  @IsBoolean()
  cache_enabled!: boolean;

  @ApiProperty({ minimum: 60, maximum: 86400 })
  @IsInt()
  @Min(60)
  @Max(86400)
  max_stale_seconds!: number;

  @ApiProperty({
    description:
      'Maximum exposure window; must not be shorter than the stale window',
    minimum: 60,
    maximum: 604800,
  })
  @IsInt()
  @Min(60)
  @Max(604800)
  max_exposure_seconds!: number;

  @ApiProperty({ description: 'Client idempotency key', format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}

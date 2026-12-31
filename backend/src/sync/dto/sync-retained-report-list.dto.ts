import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

export class SyncRetainedReportListQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class SyncRetainedReportListItemDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() report_kind!: string;
  @ApiProperty({ format: 'date-time' }) as_of_observed_at!: Date;
}

export class SyncRetainedReportPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [SyncRetainedReportListItemDto], maxItems: 100 })
  items!: SyncRetainedReportListItemDto[];
  @ApiProperty({ type: String, nullable: true }) nextCursor!: string | null;
}

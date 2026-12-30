import { Transform } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { queryInt } from '../../common/dto/query-int.transform';

/** Feature 31 FR-044: one keyset page of committed sessions. */
export class CommittedSessionsQueryDto {
  @ApiPropertyOptional({ default: 25, minimum: 1, maximum: 100 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  @Transform(({ value }) => queryInt(value))
  limit?: number = 25;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'meta.nextCursor of the previous page',
  })
  @IsOptional()
  @IsUUID()
  after?: string;
}

export class CommittedSessionListItemDto {
  @ApiProperty({ format: 'uuid' })
  session_id!: string;

  @ApiProperty({ format: 'uuid' })
  cohort_id!: string;

  @ApiProperty({ nullable: true, type: String })
  class_name!: string | null;

  @ApiProperty({ format: 'date' })
  session_date!: string;

  @ApiProperty()
  configured_session_id!: string;
}

export class CommittedSessionsMetaDto {
  @ApiProperty({ minimum: 1, maximum: 100 })
  limit!: number;

  @ApiProperty()
  hasMore!: boolean;

  @ApiProperty({ nullable: true, type: String })
  nextCursor!: string | null;
}

export class CommittedSessionsPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';

  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  paging_mode!: 'LIVE_KEYSET';

  @ApiProperty({ type: [CommittedSessionListItemDto], maxItems: 100 })
  data!: CommittedSessionListItemDto[];

  @ApiProperty({ type: CommittedSessionsMetaDto })
  meta!: CommittedSessionsMetaDto;
}

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { LIST_CURSOR_MAX_LENGTH } from '../../../common/bound-list-cursor.helper';

/** Feature 96 FR-019: cursor and limit only; there is no page number. */
export class LearnerBatchListQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ maxLength: LIST_CURSOR_MAX_LENGTH })
  @IsOptional()
  @IsString()
  @MaxLength(LIST_CURSOR_MAX_LENGTH)
  cursor?: string;
}

export class LearnerBatchListCountsDto {
  @ApiProperty({ description: 'Learners the batch created' })
  total!: number;

  @ApiProperty({ description: 'Of those, holding an open membership' })
  placed!: number;

  @ApiProperty()
  unplaced!: number;
}

export class LearnerBatchListRowDto {
  @ApiProperty({ format: 'uuid' })
  batch_id!: string;

  @ApiProperty({ format: 'date-time' })
  created_at!: string;

  @ApiProperty()
  created_by_name!: string;

  @ApiProperty()
  state!: string;

  @ApiProperty({ type: LearnerBatchListCountsDto })
  @Type(() => LearnerBatchListCountsDto)
  counts!: LearnerBatchListCountsDto;
}

export class LearnerBatchListMetaDto {
  @ApiProperty()
  limit!: number;

  @ApiProperty()
  hasMore!: boolean;

  @ApiProperty({ type: String, nullable: true })
  nextCursor!: string | null;
}

export class LearnerBatchListDto {
  @ApiProperty({ type: [LearnerBatchListRowDto] })
  @Type(() => LearnerBatchListRowDto)
  data!: LearnerBatchListRowDto[];

  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: LearnerBatchListMetaDto })
  @Type(() => LearnerBatchListMetaDto)
  meta!: LearnerBatchListMetaDto;
}

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';
import { FROM_STATUSES, TO_STATUSES, type ToStatus } from './steps';

export class TranscriptQueueQueryDto {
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

export class MoveTranscriptRequestDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ enum: FROM_STATUSES, description: 'the status reviewed' })
  @IsIn(FROM_STATUSES)
  from_status!: (typeof FROM_STATUSES)[number];

  @ApiProperty({ enum: TO_STATUSES })
  @IsIn(TO_STATUSES)
  to_status!: ToStatus;
}

export class TranscriptQueueItemDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() student_name!: string;
  @ApiProperty({ type: String, nullable: true }) request_type!: string | null;
  @ApiProperty({ type: String, nullable: true }) purpose!: string | null;
  @ApiProperty() status!: string;
  @ApiProperty({ type: String, nullable: true }) created_at!: string | null;
}

export class TranscriptQueuePageDto {
  @ApiProperty({ type: [TranscriptQueueItemDto], maxItems: 100 })
  items!: TranscriptQueueItemDto[];
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
}

export class TranscriptRequestMoveViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() status!: string;
}

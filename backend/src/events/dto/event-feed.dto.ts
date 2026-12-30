import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export const EVENT_FEED_DEFAULT_LIMIT = 25;
export const EVENT_FEED_MAX_LIMIT = 100;

export class EventFeedQueryDto {
  @ApiPropertyOptional({
    description: 'Opaque cursor returned by the previous page',
    maxLength: 512,
  })
  @IsOptional()
  @IsString()
  @MaxLength(512)
  @Matches(/^[A-Za-z0-9_-]+$/, { message: 'after must be an opaque cursor' })
  after?: string;

  @ApiPropertyOptional({
    minimum: 1,
    maximum: EVENT_FEED_MAX_LIMIT,
    default: EVENT_FEED_DEFAULT_LIMIT,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100) // == EVENT_FEED_MAX_LIMIT; a literal so the FR-014 inventory reads it
  limit: number = EVENT_FEED_DEFAULT_LIMIT;
}

export class EventFeedItemDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({
    enum: [
      'new_notification',
      'new_message',
      'attendance_update',
      'grade_posted',
      'read_receipt_updated',
    ],
  })
  type!: string;

  @ApiProperty({ example: 'conversation_message' })
  entity_type!: string;

  @ApiProperty({ format: 'uuid' })
  entity_id!: string;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description: 'Minimal non-authoritative refetch hint',
  })
  payload!: Record<string, unknown>;

  @ApiProperty({ format: 'date-time' })
  occurred_at!: string;
}

export class EventFeedResponseDto {
  @ApiProperty({ type: [EventFeedItemDto] })
  events!: EventFeedItemDto[];

  @ApiProperty({ type: String, enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';

  @ApiProperty({ description: 'Opaque cursor for the next request' })
  next_cursor!: string;

  @ApiProperty({
    description: 'A further authorized page is immediately known',
  })
  has_more!: boolean;

  @ApiProperty({
    description: 'Client must perform authoritative bounded resynchronization',
  })
  resync_required!: boolean;

  @ApiProperty({ minimum: 1000, maximum: 30000 })
  retry_after_ms!: number;
}

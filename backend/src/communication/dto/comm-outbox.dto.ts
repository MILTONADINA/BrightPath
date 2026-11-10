import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { Type } from 'class-transformer';
import {
  RECIPIENT_LINK_PURPOSES,
  type RecipientLinkPurpose,
} from './comm-recipient-link.dto';

export const COMM_OUTBOX_MAX_LEARNERS = 100;

export class CommOutboxEnqueueDto {
  @ApiProperty({
    description: 'Idempotency key for this batch',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'School the message is sent for',
    format: 'uuid',
  })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({
    enum: RECIPIENT_LINK_PURPOSES,
    description:
      'Message purpose, fixed at enqueue. The audience is resolved only from relationships established for it.',
  })
  @IsIn(RECIPIENT_LINK_PURPOSES)
  purpose!: RecipientLinkPurpose;

  @ApiProperty({ description: 'SMS body', maxLength: 1600 })
  @IsString()
  @MinLength(1)
  @MaxLength(1600)
  body!: string;

  @ApiProperty({
    description:
      'Learners whose recipients (by relationship) receive the message',
    type: [String],
    maxItems: COMM_OUTBOX_MAX_LEARNERS,
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(COMM_OUTBOX_MAX_LEARNERS)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  learner_refs!: string[];
}

export class CommOutboxListQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ minimum: 0, default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset?: number;
}

export class CommOutboxItemDto {
  @ApiProperty() id!: string;
  @ApiProperty() state!: string;
  @ApiProperty() purpose!: string;
  @ApiProperty() recipient_relationship_id!: string;
  @ApiProperty() reserved_segments!: number;
  @ApiPropertyOptional() suppression_reason!: string | null;
  @ApiProperty() created_at!: Date;
}

export class CommOutboxEnqueueResponseDto {
  @ApiProperty() intent_id!: string;
  @ApiProperty() replayed!: boolean;
  @ApiProperty() queued!: number;
  @ApiProperty() reserved_segments!: number;
  @ApiProperty({ type: [CommOutboxItemDto] }) items!: CommOutboxItemDto[];
}

export class CommOutboxListResponseDto {
  @ApiProperty({ type: [CommOutboxItemDto] }) items!: CommOutboxItemDto[];
  @ApiProperty() limit!: number;
  @ApiProperty() offset!: number;
  @ApiProperty() has_more!: boolean;
}

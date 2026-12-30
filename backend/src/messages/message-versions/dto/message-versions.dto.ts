import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/**
 * Edit body. There is deliberately no recipient, participant or attachment
 * field: an edit can never add recipients or replace accepted attachments,
 * and the global ValidationPipe (forbidNonWhitelisted) rejects any such field.
 */
export class DurableProcessEditMessageDto {
  @ApiProperty({ maxLength: 10000 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(10000)
  body!: string;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 1,
    description: 'Version the edit was based on',
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  base_version!: number;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}

/** Retract body. No provider-cancellation or other-participant field exists. */
export class DurableProcessRetractMessageDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}

export class DurableProcessMessageHistoryQueryDto {
  @ApiPropertyOptional({
    maximum: 2147483647,
    minimum: 1,
    description: 'Return versions below this number',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  before_version?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class DurableProcessMessageVersionDto {
  @ApiProperty({ format: 'uuid' })
  message_id!: string;

  @ApiProperty()
  version!: number;

  @ApiProperty({ enum: ['ORIGINAL', 'EDIT', 'RETRACTION'] })
  kind!: string;

  @ApiPropertyOptional({ nullable: true, type: String })
  content!: string | null;

  @ApiProperty({
    description: 'Number of accepted attachment identities retained',
  })
  attachments_retained!: number;

  @ApiProperty({
    description:
      'Audience size of this version (never larger than the original)',
  })
  audience_size!: number;

  @ApiProperty({ format: 'uuid' })
  editor_id!: string;

  @ApiProperty({ description: 'True when the intent was already committed' })
  replayed!: boolean;

  @ApiProperty({ format: 'date-time' })
  created_at!: string;
}

export class DurableProcessMessageRetractionDto {
  @ApiProperty({ format: 'uuid' })
  message_id!: string;

  @ApiProperty()
  retracted!: boolean;

  @ApiProperty()
  version!: number;

  @ApiProperty({ description: 'Prior versions are retained as evidence' })
  evidence_preserved!: boolean;

  @ApiProperty({
    description: 'An active safeguarding/legal hold covers this message',
  })
  evidence_held!: boolean;

  @ApiProperty({
    enum: ['NOT_ATTEMPTED'],
    description: 'Provider sends are never cancelled or reported as cancelled',
  })
  provider_cancellation!: string;

  @ApiProperty()
  replayed!: boolean;
}

export class DurableProcessMessageHistoryDto {
  @ApiProperty({ type: [DurableProcessMessageVersionDto] })
  data!: DurableProcessMessageVersionDto[];

  @ApiPropertyOptional({ nullable: true, type: Number })
  next_before_version!: number | null;
}

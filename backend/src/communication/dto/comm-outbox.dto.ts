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
  @Max(2147483647)
  offset?: number;
}

export class CommOutboxItemDto {
  @ApiProperty() id!: string;
  @ApiProperty() state!: string;
  @ApiProperty() purpose!: string;
  @ApiProperty() recipient_relationship_id!: string;
  @ApiProperty() reserved_segments!: number;
  @ApiProperty({ type: String, nullable: true })
  suppression_reason!: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
}

/**
 * features/feature-09 FR-013 (BP-BLUEPRINT-0285-R03-AC-001): the server-materialised
 * audience of one accepted batch. The estimate, the exclusions and the committed
 * recipients are three different figures; none is ever a caller-supplied count.
 */
export class CommOutboxAudienceDto {
  @ApiProperty({
    type: Number,
    nullable: true,
    description:
      'Server estimate: the distinct learners asked for. Null when no estimate was recorded.',
  })
  estimated!: number | null;

  @ApiProperty({ description: 'Recipients committed to the outbox' })
  committed!: number;

  @ApiProperty({
    description:
      'Learners excluded because no current relationship exists for the purpose',
  })
  excluded!: number;

  @ApiProperty({ enum: ['NOT_MATERIALIZED', 'PARTIAL', 'COMPLETE'] })
  status!: string;
}

export class CommOutboxEnqueueResponseDto {
  @ApiProperty() intent_id!: string;
  @ApiProperty() replayed!: boolean;
  @ApiProperty({ type: CommOutboxAudienceDto })
  audience!: CommOutboxAudienceDto;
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

/**
 * features/feature-09 FR-013 / US-09.4: GET /communication/dispatches/{id}. The id is
 * the dispatch's intent_id (the enqueue batch). One row per recipient and channel.
 */
export const COMM_DISPATCH_OUTCOMES = [
  'pending',
  'suppressed',
  'accepted',
  'delivered',
  'undelivered',
  'failed',
  'indeterminate',
] as const;
export type CommDispatchOutcome = (typeof COMM_DISPATCH_OUTCOMES)[number];

export class CommDispatchStateParamsDto {
  @ApiProperty({ format: 'uuid', description: 'The dispatch intent_id' })
  @IsUUID()
  id!: string;
}

export class CommDispatchStateQueryDto {
  @ApiProperty({
    format: 'uuid',
    description: 'School the dispatch was sent for',
  })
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
  @Max(2147483647)
  offset?: number;
}

export class CommDispatchRecipientStateDto {
  @ApiProperty({
    description: 'The one provider operation for this recipient and channel',
  })
  operation_ref!: string;

  @ApiProperty() recipient_relationship_id!: string;

  @ApiProperty({ example: 'sms' }) channel!: string;

  @ApiProperty({ enum: COMM_DISPATCH_OUTCOMES })
  outcome!: CommDispatchOutcome;

  @ApiProperty({
    description:
      'True only when the provider accepted the operation. Acceptance is not delivery and never a read.',
  })
  provider_accepted!: boolean;

  @ApiProperty({
    type: Boolean,
    nullable: true,
    description:
      'Null: this channel has no push wake. A push wake is never a read.',
  })
  pushed!: boolean | null;

  @ApiProperty({
    type: Boolean,
    nullable: true,
    description:
      'Set only from an authenticated delivery report of a provider that supports them; null when unknown or unsupported.',
  })
  delivered!: boolean | null;

  @ApiProperty({
    type: Boolean,
    nullable: true,
    description:
      'Null: this channel has no recipient acknowledgement source. Read is set only from an authenticated acknowledgement, never from provider or push state.',
  })
  read_acknowledged!: boolean | null;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Registered reason code',
  })
  reason!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  not_before!: Date | null;

  @ApiProperty({ type: String, format: 'date-time' }) updated_at!: Date;

  @ApiProperty({
    type: String,
    nullable: true,
    pattern: '^\\d+$',
    description:
      'Verified operation cost in exact integer minor units; null when unknown',
    example: '80',
  })
  cost_minor!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    pattern: '^[A-Z]{3}$',
    description:
      'ISO 4217 currency of cost_minor; null when the cost is unverified',
  })
  currency!: string | null;
}

export class CommDispatchStateResponseDto {
  @ApiProperty() dispatch_ref!: string;
  @ApiProperty({ type: [CommDispatchRecipientStateDto] })
  items!: CommDispatchRecipientStateDto[];
  @ApiProperty() limit!: number;
  @ApiProperty() offset!: number;
  @ApiProperty() has_more!: boolean;
}

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateBy,
  type ValidationOptions,
} from 'class-validator';
import { RICH_TEXT_MAX_BYTES } from '../lms-rich-text.helper';

/** Serialized-size bound checked by the DTO before any parse work (O-68-3). */
function LmsForumMaxJsonBytes(max: number, options?: ValidationOptions) {
  return ValidateBy(
    {
      name: 'lmsForumMaxJsonBytes',
      validator: {
        validate: (value: unknown) => {
          try {
            const text = JSON.stringify(value);
            return (
              typeof text === 'string' && Buffer.byteLength(text, 'utf8') <= max
            );
          } catch {
            return false;
          }
        },
        defaultMessage: () => `document must serialize to at most ${max} bytes`,
      },
    },
    options,
  );
}

const RICH_TEXT_DOC = {
  type: 'object',
  description:
    'Rich-text document: doc, paragraph, text (marks bold/italic), bullet_list, ' +
    'ordered_list, list_item, hard_break. 64 KiB, depth 8, 200 nodes.',
  additionalProperties: true,
} as const;

/** Body for POST /lms/forums/:forumId/topics. Author and audience are server-derived. */
export class LmsForumTopicCreateDto {
  @ApiProperty({ minLength: 1, maxLength: 300 })
  @IsString()
  @MinLength(1)
  @MaxLength(300)
  title!: string;

  @ApiProperty(RICH_TEXT_DOC)
  @IsObject()
  @LmsForumMaxJsonBytes(RICH_TEXT_MAX_BYTES)
  body!: Record<string, unknown>;

  @ApiProperty({ minLength: 8, maxLength: 128 })
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  intent_id!: string;
}

/** Body for POST /lms/topics/:topicId/replies. */
export class LmsForumReplyCreateDto {
  @ApiProperty(RICH_TEXT_DOC)
  @IsObject()
  @LmsForumMaxJsonBytes(RICH_TEXT_MAX_BYTES)
  body!: Record<string, unknown>;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  parent_reply_id?: string;

  @ApiProperty({ minLength: 8, maxLength: 128 })
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  intent_id!: string;
}

/** Body for pin/unpin/lock/unlock: an attributable, versioned transition. */
export class LmsForumContributionTransitionDto {
  @ApiProperty({
    maximum: 2147483647,
    minimum: 1,
    description: 'state_version the caller last read',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  base_version!: number;

  @ApiProperty({ minLength: 1, maxLength: 2000 })
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  reason!: string;

  @ApiProperty({ minLength: 8, maxLength: 128 })
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  intent_id!: string;
}

/** Body for endorse / endorse/revoke: names the exact reply version. */
export class LmsForumEndorseDto extends LmsForumContributionTransitionDto {
  @ApiProperty({ maximum: 2147483647, minimum: 1 })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  reply_version!: number;
}

export class LmsForumTopicReadQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ description: 'Opaque reply cursor from a prior page' })
  @IsOptional()
  @IsString()
  @MaxLength(256)
  cursor?: string;
}

export class LmsForumTopicStateDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) forum_id!: string;
  @ApiProperty() current_version!: number;
  @ApiProperty({ enum: ['unpinned', 'pinned'] }) pin_state!: string;
  @ApiProperty({ enum: ['open', 'locked'] }) lock_state!: string;
  @ApiProperty() state_version!: number;
}

export class LmsForumReplyStateDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) topic_id!: string;
  @ApiProperty() topic_version!: number;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  parent_reply_id!: string | null;
  @ApiProperty() current_version!: number;
  @ApiProperty({ enum: ['none', 'endorsed'] }) endorsement_state!: string;
  @ApiProperty({ nullable: true }) endorsed_version!: number | null;
  @ApiProperty() state_version!: number;
}

export class LmsForumReplyReadDto extends LmsForumReplyStateDto {
  @ApiProperty({ format: 'uuid' }) author_id!: string;
  @ApiProperty({
    ...RICH_TEXT_DOC,
    description: 'Validated allowlist document',
  })
  body!: Record<string, unknown>;
  @ApiProperty({ description: 'Inert HTML from the safe renderer' })
  body_html!: string;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
}

export class LmsForumCountersDto {
  @ApiProperty({ description: 'Telemetry only; never grants access' })
  views!: number;
  @ApiProperty({ description: 'Telemetry only; never grants access' })
  replies!: number;
}

export class LmsForumTopicCapabilitiesDto {
  @ApiProperty() can_pin!: boolean;
  @ApiProperty() can_lock!: boolean;
  @ApiProperty() can_endorse!: boolean;
}

export class LmsForumTopicReadDto extends LmsForumTopicStateDto {
  @ApiProperty() title!: string;
  @ApiProperty({
    ...RICH_TEXT_DOC,
    description: 'Validated allowlist document',
  })
  body!: Record<string, unknown>;
  @ApiProperty({ description: 'Inert HTML from the safe renderer' })
  body_html!: string;
  @ApiProperty({ format: 'uuid' }) author_id!: string;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
  @ApiProperty({ type: LmsForumCountersDto }) counters!: LmsForumCountersDto;
  @ApiProperty({ type: LmsForumTopicCapabilitiesDto })
  capabilities!: LmsForumTopicCapabilitiesDto;
  @ApiProperty({ type: [LmsForumReplyReadDto] })
  replies!: LmsForumReplyReadDto[];
  @ApiProperty({ type: String, nullable: true }) next_reply_cursor!:
    string | null;
}

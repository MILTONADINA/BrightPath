import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Length,
} from 'class-validator';
import { LMS_REPLY_BODY_MAX } from '../lms-discussion-unlocking.helper';

/**
 * Body for the legacy POST /lms/forums/:forumId/posts. Feature 67 migrates
 * this route onto the reply transition (POST /lms/topics/:id/replies), so the
 * body is accepted only when it can be expressed as one reply:
 *
 * - `parent_post_id` is required in effect: a post without a parent is a new
 *   topic, which needs the draft and publish transitions, so it is refused
 *   with the disabled-operation response;
 * - `intent_id` is required in effect: the reply receipt is idempotent on it,
 *   so a legacy client that sends none is refused rather than written twice;
 * - `attachments` are refused: the reply path stores none, and dropping them
 *   silently would lose the caller's bytes. File bytes travel only through a
 *   backend-issued storage capability.
 *
 * Server-owned fields are never read from the body: tenant_id and author_id
 * come from the session, forum_id from the path.
 */
export class LmsDiscussionLegacyPostDto {
  @ApiProperty({ maxLength: LMS_REPLY_BODY_MAX, description: 'Plain text.' })
  @IsString()
  @Length(1, LMS_REPLY_BODY_MAX)
  content!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'The contribution this reply answers (required in effect).',
  })
  @IsOptional()
  @IsUUID()
  parent_post_id?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'Durable intent id (required in effect); a repeat returns the recorded receipt.',
  })
  @IsOptional()
  @IsUUID()
  intent_id?: string;

  @ApiPropertyOptional({
    type: Object,
    nullable: true,
    description: 'Not supported on the migrated path; a value is refused.',
  })
  @IsOptional()
  @IsObject()
  attachments?: Record<string, unknown>;
}

/** Minimum-disclosure reply receipt returned by the migrated route. */
export class LmsDiscussionLegacyPostReceiptDto {
  @ApiProperty({ format: 'uuid' })
  transition_id!: string;

  @ApiProperty({ example: 'reply' })
  operation!: string;

  @ApiProperty({ example: 'contribution' })
  object_kind!: string;

  @ApiProperty({ format: 'uuid' })
  object_id!: string;

  @ApiProperty()
  base_version!: number;

  @ApiProperty()
  result_version!: number;

  @ApiProperty({ format: 'date-time' })
  recorded_at!: string;
}

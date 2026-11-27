import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

/** discussion_forums.title is VarChar(500). */
export const LMS_DISCUSSION_FORUM_TITLE_MAX = 500;

/** discussion_forums.description is TEXT; FR-015 (feature 79) bounds every string. */
export const LMS_DISCUSSION_FORUM_DESCRIPTION_MAX = 5000;

/**
 * Body for the legacy POST /lms/forums (feature 67 migration,
 * features/feature-67-lms-discussion-unlocking.md, Data Model Requirements).
 *
 * The mutable `is_locked` flag left the enabled path: a lock is only the
 * versioned lock transition (POST /lms/topics/:id/lock), so this DTO has no
 * `is_locked` field and the global ValidationPipe (forbidNonWhitelisted)
 * answers 400 when a client still sends one. `class_id` is required because
 * the leaf school of a forum is its class's organization; a class-less forum
 * has no school and could never be resolved by the discussion path (a NULL
 * school is never a wildcard). tenant_id and created_by come from the
 * session, never the body.
 */
export class LmsDiscussionForumCreateDto {
  @ApiProperty({ maxLength: LMS_DISCUSSION_FORUM_TITLE_MAX })
  @IsString()
  @MaxLength(LMS_DISCUSSION_FORUM_TITLE_MAX)
  title!: string;

  @ApiPropertyOptional({
    nullable: true,
    maxLength: LMS_DISCUSSION_FORUM_DESCRIPTION_MAX,
  })
  @IsOptional()
  @IsString()
  @MaxLength(LMS_DISCUSSION_FORUM_DESCRIPTION_MAX)
  description?: string;

  @ApiProperty({
    format: 'uuid',
    description: 'The class whose leaf school owns the forum.',
  })
  @IsUUID()
  class_id!: string;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  course_id?: string;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  subject_id?: string;
}

/** Response of the legacy forum create (dates as ISO strings). */
export class LmsDiscussionForumViewDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  tenant_id!: string;

  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  course_id!: string | null;

  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  subject_id!: string | null;

  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  class_id!: string | null;

  @ApiProperty()
  title!: string;

  @ApiProperty({ nullable: true, type: String })
  description!: string | null;

  @ApiProperty({ format: 'uuid' })
  created_by!: string;

  @ApiProperty({
    description:
      'Legacy column, always false on create; the lock state is the lock transition.',
  })
  is_locked!: boolean;

  @ApiProperty({ format: 'date-time' })
  created_at!: string;

  @ApiProperty({ format: 'date-time' })
  updated_at!: string;
}

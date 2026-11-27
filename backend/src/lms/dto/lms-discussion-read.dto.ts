import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsInt,
  IsOptional,
  IsUUID,
  Max,
  Min,
} from 'class-validator';
import {
  LMS_DISCUSSION_CAPABILITIES,
  type LmsDiscussionCapabilityId,
} from '../../common/capabilities/lms-discussion.capabilities';
import {
  LMS_PAGE_DEFAULT,
  LMS_PAGE_MAX,
} from '../lms-discussion-unlocking.helper';

/**
 * Feature-67 read DTOs (FR-001, FR-002, FR-003, FR-004, FR-008; US-67.1,
 * US-67.3, US-67.4): forum list, topic list and the thread-view response.
 * Keyset cursors are (created_at, id); default 25, at most 100 per page.
 */

/** Keyset page bounds shared by the forum and topic lists. */
export class LmsDiscussionKeysetQueryDto {
  @ApiPropertyOptional({
    minimum: 1,
    maximum: LMS_PAGE_MAX,
    default: LMS_PAGE_DEFAULT,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  // FR-015 (feature 79): a numeric literal so the DTO inventory proves the
  // page size is <= 100; equals LMS_PAGE_MAX.
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    format: 'date-time',
    description:
      'Keyset cursor: created_at of the last row of the previous page.',
  })
  @IsOptional()
  @IsDateString()
  after_created_at?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Keyset cursor: id of the last row of the previous page.',
  })
  @IsOptional()
  @IsUUID()
  after_id?: string;
}

/** GET /lms/forums query. */
export class LmsDiscussionForumListQueryDto extends LmsDiscussionKeysetQueryDto {
  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Only forums bound to this class (still audience-filtered).',
  })
  @IsOptional()
  @IsUUID()
  class_id?: string;
}

/** GET /lms/forums/:forumId/topics query. */
export class LmsDiscussionTopicListQueryDto extends LmsDiscussionKeysetQueryDto {}

export class LmsDiscussionKeysetCursorDto {
  @ApiProperty({ format: 'date-time' })
  after_created_at!: string;

  @ApiProperty({ format: 'uuid' })
  after_id!: string;
}

export class LmsDiscussionForumItemDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ maxLength: 500 })
  title!: string;

  @ApiProperty({ type: String, nullable: true })
  description!: string | null;

  @ApiProperty({ format: 'uuid' })
  class_id!: string;

  @ApiProperty({ format: 'date-time' })
  created_at!: string;

  @ApiProperty({
    description:
      'Legacy forum-level lock flag (read-only). Thread locks are transitions; see the thread view.',
  })
  forum_locked!: boolean;

  /** Course the forum is published to. Null when the forum has no course. */
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  course_id!: string | null;

  /** Course name in this tenant. Null when there is no course or the name is outside the tenant. */
  @ApiProperty({ type: String, nullable: true, maxLength: 255 })
  course_title!: string | null;

  /**
   * Exact feature-67 capability ids held in this forum's school.
   * Empty when none are granted (deny by default; OWNER-GRANT-001).
   */
  @ApiProperty({ enum: LMS_DISCUSSION_CAPABILITIES, isArray: true })
  viewer_capabilities!: string[];
}

export class LmsDiscussionForumPageDto {
  @ApiProperty({ type: [LmsDiscussionForumItemDto] })
  items!: LmsDiscussionForumItemDto[];

  @ApiProperty({ type: LmsDiscussionKeysetCursorDto, nullable: true })
  next_cursor!: LmsDiscussionKeysetCursorDto | null;
}

export class LmsDiscussionTopicItemDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  forum_id!: string;

  @ApiProperty({ format: 'uuid' })
  author_id!: string;

  @ApiProperty({ format: 'date-time' })
  created_at!: string;

  @ApiProperty({
    maxLength: 280,
    description: 'Plain-text opening of the topic body (bounded projection).',
  })
  excerpt!: string;

  @ApiProperty({
    description:
      'false only for the caller’s own unpublished draft; other drafts are never listed.',
  })
  published!: boolean;

  @ApiProperty({ description: 'Thread lock state from the lock transitions.' })
  locked!: boolean;

  @ApiProperty({
    minimum: 1,
    description:
      'Current topic version (base_version for publish, lock, reopen).',
  })
  version!: number;
}

export class LmsDiscussionTopicPageDto {
  @ApiProperty({ type: [LmsDiscussionTopicItemDto] })
  items!: LmsDiscussionTopicItemDto[];

  @ApiProperty({ type: LmsDiscussionKeysetCursorDto, nullable: true })
  next_cursor!: LmsDiscussionKeysetCursorDto | null;
}

export class LmsDiscussionModerationSummaryDto {
  @ApiProperty({ format: 'uuid', description: 'The decision an appeal names.' })
  transition_id!: string;

  @ApiProperty({ enum: ['quarantine', 'block'] })
  operation!: 'quarantine' | 'block';

  @ApiProperty({ enum: ['in_effect', 'appealed'] })
  state!: 'in_effect' | 'appealed';

  @ApiProperty({
    description:
      'True only for the affected participant holding the appeal capability inside the school’s signed appeal window.',
  })
  appealable!: boolean;

  @ApiProperty({ format: 'date-time' })
  recorded_at!: string;
}

export class LmsDiscussionThreadStateDto {
  @ApiProperty()
  locked!: boolean;

  @ApiProperty({ minimum: 1, description: 'Topic version (lock/reopen base).' })
  version!: number;
}

export class LmsDiscussionContributionViewDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid', type: String, nullable: true })
  parent_id!: string | null;

  @ApiProperty({ format: 'uuid' })
  author_id!: string;

  @ApiProperty({ format: 'date-time' })
  created_at!: string;

  @ApiProperty({ minimum: 1 })
  version!: number;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'null when the server withholds the bytes.',
  })
  body!: string | null;

  @ApiProperty({ enum: ['visible', 'quarantined', 'withheld'] })
  state!: 'visible' | 'quarantined' | 'withheld';

  @ApiProperty()
  pinned!: boolean;

  @ApiProperty({ type: Number, nullable: true })
  endorsed_version!: number | null;

  @ApiProperty({
    type: LmsDiscussionModerationSummaryDto,
    nullable: true,
    description:
      'Only for the contribution’s author or a moderation.read holder; never reasons or safeguarding detail.',
  })
  moderation!: LmsDiscussionModerationSummaryDto | null;

  @ApiProperty({
    type: Number,
    nullable: true,
    description:
      'Author’s participant version (block base); only for a block holder or the author.',
  })
  participant_version!: number | null;
}

export class LmsDiscussionThreadPageDto {
  @ApiProperty({ type: [LmsDiscussionContributionViewDto] })
  items!: LmsDiscussionContributionViewDto[];

  @ApiProperty({ type: LmsDiscussionKeysetCursorDto, nullable: true })
  next_cursor!: LmsDiscussionKeysetCursorDto | null;

  @ApiProperty({
    isArray: true,
    enum: LMS_DISCUSSION_CAPABILITIES,
    description:
      'Exact thread capabilities the caller holds here; [] by default.',
  })
  viewer_capabilities!: LmsDiscussionCapabilityId[];

  @ApiProperty({ type: LmsDiscussionThreadStateDto })
  thread!: LmsDiscussionThreadStateDto;
}

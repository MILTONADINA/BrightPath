import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  FEEDBACK_AUDIENCES,
  PANEL_DECISIONS,
  type FeedbackAudience,
  type PanelDecision,
} from '../research-review.helper';

/** Feedback audiences a staff reader may be given (student-facing audiences are out of this release). */
export const STAFF_FEEDBACK_AUDIENCES: FeedbackAudience[] =
  FEEDBACK_AUDIENCES.filter((audience) => audience !== 'student_self');

/** Body for POST /university/research/:id/reviews. */
export class CreateResearchReviewDto {
  @ApiProperty({
    description: 'Idempotency key for this panel decision',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'Proposal version the panel examined',
    minimum: 1,
    example: 1,
  })
  @IsInt()
  @Min(1)
  @Max(100000)
  examined_version!: number;

  @ApiProperty({
    description: 'Panel decision on the examined version',
    enum: PANEL_DECISIONS,
  })
  @IsIn(PANEL_DECISIONS as readonly string[])
  decision!: PanelDecision;

  @ApiPropertyOptional({
    description:
      'Reasons. Required for every decision other than approve; each reason is shown to the audiences named in feedback_audiences.',
    type: [String],
    maxItems: 20,
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(500, { each: true })
  reasons?: string[];

  @ApiPropertyOptional({
    description: 'Audiences that may receive the reasons (none by default)',
    enum: STAFF_FEEDBACK_AUDIENCES,
    isArray: true,
    maxItems: 2,
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(2)
  @IsIn(STAFF_FEEDBACK_AUDIENCES as readonly string[], { each: true })
  feedback_audiences?: FeedbackAudience[];

  @ApiPropertyOptional({
    description:
      'Internal notes. Never released by any read path; stored for the panel only.',
    maxLength: 2000,
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  internal_notes?: string;

  @ApiPropertyOptional({
    description:
      'Person ids the panel member declares as a relationship to the student or supervisor (recusal basis)',
    type: [String],
    maxItems: 50,
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsUUID('all', { each: true })
  declared_conflict_person_ids?: string[];
}

/** Query for GET /university/research/:id/reviews/:reviewId/feedback. */
export class ResearchReviewFeedbackQueryDto {
  @ApiProperty({
    description: 'Audience the feedback is requested for',
    enum: STAFF_FEEDBACK_AUDIENCES,
  })
  @IsIn(STAFF_FEEDBACK_AUDIENCES as readonly string[])
  audience!: FeedbackAudience;
}

import { ApiProperty } from '@nestjs/swagger';
import {
  LMS_JOURNEY_LATENESS_CLASSIFICATIONS,
  LMS_JOURNEY_REVIEW_OUTCOMES,
  LmsAssignmentJourneyGraderAttemptFileDto,
} from './lms-assignment-journey.dto';

/**
 * Gate [56] / INV-CONTRACT-023 response DTOs of the feature 64 assignment
 * journey. Each class mirrors the body its service builds (camelCase, as the
 * journey mappers emit it); none of them is a request DTO.
 */

const RESULT_STATES = ['DRAFT', 'RETURNED', 'PUBLISHED'];
const DELIVERY_STATES = [
  'PENDING',
  'PROVIDER_ACCEPTED',
  'DELIVERED',
  'FAILED',
  'INDETERMINATE',
];

/** POST /assignments/:id/publications: the new (201) or replayed (200) publication. */
export class LmsAssignmentJourneyPublicationViewDto {
  @ApiProperty({ type: String, format: 'uuid' })
  publicationId!: string;

  @ApiProperty({ type: 'integer', description: 'Published version number' })
  version!: number;

  @ApiProperty({ type: 'integer' })
  audienceCount!: number;
}

/**
 * POST /assignments/lateness/:attemptId/review: `factBody` of the appended
 * REVIEWED fact version (201), or of that same version on a replay (200).
 */
export class LmsAssignmentJourneyLatenessReviewViewDto {
  @ApiProperty({ type: 'integer', minimum: 1 })
  factVersion!: number;

  @ApiProperty({ type: String, enum: LMS_JOURNEY_LATENESS_CLASSIFICATIONS })
  classification!: string;

  @ApiProperty({ type: String, enum: ['REVIEWED'] })
  reviewState!: string;

  @ApiProperty({ type: String, enum: LMS_JOURNEY_REVIEW_OUTCOMES })
  reviewOutcome!: string;
}

/** One recipient's delivery state; the recipient is an opaque principal ref. */
export class LmsAssignmentJourneyDeliveryViewDto {
  @ApiProperty({ type: String, format: 'uuid' })
  deliveryId!: string;

  @ApiProperty({ type: String, format: 'uuid' })
  recipientRef!: string;

  @ApiProperty({ type: String })
  channel!: string;

  @ApiProperty({ type: String, enum: DELIVERY_STATES })
  state!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt!: string;

  @ApiProperty({ type: Boolean })
  retryAvailable!: boolean;
}

export class LmsAssignmentJourneyDeliveryPageDto {
  @ApiProperty({ type: [LmsAssignmentJourneyDeliveryViewDto], maxItems: 100 })
  data!: LmsAssignmentJourneyDeliveryViewDto[];

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  nextCursor!: string | null;
}

/** GET /assignments/:id/published-version (LearnerPublishedVersion). */
export class LmsAssignmentJourneyPublishedVersionDto {
  @ApiProperty({ type: String, format: 'uuid' })
  assignmentId!: string;

  @ApiProperty({ type: String, format: 'uuid' })
  publicationId!: string;

  @ApiProperty({ type: String, format: 'uuid' })
  versionId!: string;

  @ApiProperty({ type: 'integer' })
  versionNo!: number;

  @ApiProperty({ type: String })
  title!: string;

  @ApiProperty({ type: String, nullable: true })
  instructions!: string | null;

  @ApiProperty({ type: String, description: 'Exact decimal string' })
  maxScore!: string;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  dueAt!: string | null;

  @ApiProperty({
    type: 'array',
    items: { type: 'object', additionalProperties: true },
    description: 'Stored resource references (JSON array)',
  })
  resourceRefs!: unknown;

  @ApiProperty({ type: String, format: 'date-time' })
  publishedAt!: string;
}

/** One of the learner's own attempts with its file states (attemptBody + files). */
export class LmsAssignmentJourneyLearnerAttemptDto {
  @ApiProperty({ type: String, format: 'uuid' })
  attemptId!: string;

  @ApiProperty({ type: 'integer' })
  attemptNo!: number;

  @ApiProperty({
    type: String,
    enum: ['draft', 'submitted', 'withdrawn', 'superseded', 'corrected'],
  })
  state!: string;

  @ApiProperty({ type: Boolean })
  submitted!: boolean;

  @ApiProperty({
    type: String,
    enum: LMS_JOURNEY_LATENESS_CLASSIFICATIONS,
    nullable: true,
  })
  lateness!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  receiptAt!: string | null;

  @ApiProperty({ type: [LmsAssignmentJourneyGraderAttemptFileDto] })
  files!: LmsAssignmentJourneyGraderAttemptFileDto[];
}

export class LmsAssignmentJourneyLearnerAttemptPageDto {
  @ApiProperty({
    type: [LmsAssignmentJourneyLearnerAttemptDto],
    maxItems: 100,
  })
  data!: LmsAssignmentJourneyLearnerAttemptDto[];

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  nextCursor!: string | null;
}

/** POST /assignments/submissions/:attemptId/results: the new (201) or replayed (200) version. */
export class LmsAssignmentJourneyResultRecordedDto {
  @ApiProperty({ type: String, format: 'uuid' })
  resultId!: string;

  @ApiProperty({ type: 'integer' })
  resultVersion!: number;

  @ApiProperty({ type: String, enum: RESULT_STATES })
  state!: string;
}

/** One result version (resultView). */
export class LmsAssignmentJourneyResultViewDto {
  @ApiProperty({ type: String, format: 'uuid' })
  resultId!: string;

  @ApiProperty({ type: 'integer' })
  resultVersion!: number;

  @ApiProperty({ type: String, description: 'Exact decimal string' })
  score!: string;

  @ApiProperty({ type: String, nullable: true })
  feedback!: string | null;

  @ApiProperty({ type: String, enum: RESULT_STATES })
  state!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  supersedesId!: string | null;

  @ApiProperty({ type: String, enum: DELIVERY_STATES })
  deliveryState!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: string;
}

/** GET /assignments/submissions/:attemptId/results: lineage, newest first. */
export class LmsAssignmentJourneyResultHistoryDto {
  @ApiProperty({ type: [LmsAssignmentJourneyResultViewDto], maxItems: 100 })
  data!: LmsAssignmentJourneyResultViewDto[];

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Always null: the lineage is one bounded page',
  })
  nextCursor!: string | null;
}

/** A released result version with the learner's own read instant. */
export class LmsAssignmentJourneyLearnerResultDto extends LmsAssignmentJourneyResultViewDto {
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  readAt!: string | null;
}

/** GET /assignments/:id/results/me: released versions only. */
export class LmsAssignmentJourneyLearnerResultsDto {
  @ApiProperty({ type: [LmsAssignmentJourneyLearnerResultDto], maxItems: 100 })
  data!: LmsAssignmentJourneyLearnerResultDto[];
}

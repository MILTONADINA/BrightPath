import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

const QUIZ_STATUSES = ['DRAFT', 'PUBLISHED', 'ARCHIVED'];
const ATTEMPT_STATUSES = [
  'AUTHORIZED',
  'IN_PROGRESS',
  'SUBMITTED',
  'AUTO_SUBMITTED',
  'EXPIRED',
  'ABANDONED',
  'CONFLICTED',
  'INVALIDATED',
];

/** BPB-LMS-QUIZ-MODEL bound policy version (policyView); decimals are exact strings. */
export class LmsQuizPolicyVersionViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) quiz_id!: string;
  @ApiProperty() version_no!: number;
  @ApiProperty({ description: 'Exact decimal string' }) max_score!: string;
  @ApiProperty() score_unit!: string;
  @ApiProperty() score_precision!: number;
  @ApiProperty() scoring_policy_ref!: string;
  @ApiProperty() publication_policy_ref!: string;
  @ApiProperty() timing_policy_ref!: string;
  @ApiProperty() accommodation_policy_ref!: string;
  @ApiProperty() attempts_allowed!: number;
  @ApiProperty() attempt_policy_ref!: string;
  @ApiProperty() delivery_policy_ref!: string;
  @ApiProperty() integrity_policy_ref!: string;
  @ApiProperty() explanation_policy!: string;
  @ApiProperty() duration_seconds!: number;
  @ApiProperty() opens_inclusive!: boolean;
  @ApiProperty() closes_inclusive!: boolean;
  @ApiProperty() local_timezone!: string;
  @ApiProperty() calendar_version!: string;
  @ApiProperty({ type: String, nullable: true })
  proctoring_review_ref!: string | null;
  @ApiProperty({ format: 'date-time' }) opens_at!: string;
  @ApiProperty({ format: 'date-time' }) closes_at!: string;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
}

/** One immutable quiz version (versionView). */
export class LmsQuizVersionViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) quiz_id!: string;
  @ApiProperty() version_no!: number;
  @ApiProperty({
    description:
      'Stored question order: { question_id, question_version } entries',
    type: 'array',
    items: { type: 'object', additionalProperties: true },
  })
  question_order!: unknown;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
}

/** PUT /lms/quizzes/:id/questions/order: a draft reorder carries no version. */
export class LmsQuizReorderResultDto {
  @ApiProperty({ enum: QUIZ_STATUSES }) status!: string;
  @ApiProperty({ type: LmsQuizVersionViewDto, nullable: true })
  version!: LmsQuizVersionViewDto | null;
}

/** The learner's attempt record (attemptView). */
export class LmsQuizOwnAttemptRecordDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) quiz_id!: string;
  @ApiProperty({ format: 'uuid' }) quiz_version_id!: string;
  @ApiProperty() attempt_no!: number;
  @ApiProperty({ enum: ATTEMPT_STATUSES }) status!: string;
  @ApiProperty() row_version!: number;
  @ApiProperty({ format: 'date-time' }) started_at!: string;
  @ApiProperty({ format: 'date-time' }) deadline_at!: string;
}

/** Allowlisted learner question view; never a key or rubric. */
export class LmsQuizOwnAttemptQuestionDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() question_type!: string;
  @ApiProperty() version_no!: number;
  @ApiProperty() prompt!: string;
  @ApiProperty({ description: 'Exact decimal string' }) points!: string;
  @ApiProperty({ description: 'Type-specific JSON payload' }) payload!: unknown;
  @ApiProperty({ description: 'Accessibility JSON' }) accessibility!: unknown;
  @ApiPropertyOptional({ description: 'Present only once disclosure opens' })
  explanation?: string;
}

/** Latest stored answer entry per question. */
export class LmsQuizOwnAttemptAnswerDto {
  @ApiProperty({ format: 'uuid' }) question_id!: string;
  @ApiProperty() sequence_no!: number;
  @ApiProperty({ enum: ['SAVED', 'SUBMITTED'] }) state!: string;
  @ApiProperty({ description: 'Response JSON' }) response!: unknown;
  @ApiProperty() response_type!: string;
}

/** PUT /lms/attempts/:id/answers/:questionId: the saved (or replayed) answer entry. */
export class LmsQuizAnswerSavedDto {
  @ApiProperty({ format: 'uuid' }) attempt_id!: string;
  @ApiProperty({ format: 'uuid' }) question_id!: string;
  @ApiProperty() question_version!: number;
  @ApiProperty() sequence_no!: number;
  @ApiProperty({ enum: ['SAVED', 'SUBMITTED'] }) state!: string;
  @ApiProperty({ format: 'date-time' }) saved_at!: string;
}

/** GET /lms/attempts/:id: the caller's own attempt on its bound version. */
export class LmsQuizOwnAttemptViewDto {
  @ApiProperty({ type: LmsQuizOwnAttemptRecordDto })
  attempt!: LmsQuizOwnAttemptRecordDto;
  @ApiProperty() version_no!: number;
  @ApiProperty() deadline_passed!: boolean;
  @ApiProperty({ type: [LmsQuizOwnAttemptQuestionDto] })
  questions!: LmsQuizOwnAttemptQuestionDto[];
  @ApiProperty({ type: [LmsQuizOwnAttemptAnswerDto] })
  answers!: LmsQuizOwnAttemptAnswerDto[];
}

/** A quiz as quizView returns it (create, replayed create, draft edit). */
export class LmsQuizViewDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String })
  title!: string;

  @ApiProperty({ type: String })
  assessment_category_version!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  class_id!: string | null;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  subject_id!: string | null;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  offering_id!: string | null;

  @ApiProperty({ type: String, enum: ['DRAFT', 'PUBLISHED', 'ARCHIVED'] })
  status!: string;

  @ApiProperty({ type: 'integer' })
  row_version!: number;

  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  updated_at!: string;
}

/** Author-facing question (questionAuthorView); keys are never part of it. */
export class LmsQuizQuestionAuthorViewDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, format: 'uuid' })
  quiz_id!: string;

  @ApiProperty({ type: String })
  question_type!: string;

  @ApiProperty({ type: 'integer' })
  version_no!: number;

  @ApiProperty({ type: 'integer' })
  position!: number;

  @ApiProperty({ type: String })
  prompt!: string;

  @ApiProperty({ type: String, description: 'Exact decimal string' })
  points!: string;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description: 'Type-specific JSON payload',
  })
  payload!: Record<string, unknown>;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description: 'Accessibility JSON',
  })
  accessibility!: Record<string, unknown>;

  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
}

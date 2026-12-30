import { ApiProperty } from '@nestjs/swagger';
import { AcademicPublicationReviewVersionDto } from './academic-publication-review-queue.dto';

/**
 * Response shapes of the grade lifecycle commands and reads (INV-CONTRACT-023).
 * A single version is `toGradeVersionView` (grade-version-view.helper.ts), already
 * published as `AcademicPublicationReviewVersionDto`; each class below mirrors
 * the exact object its service returns, and the per-controller
 * `*.response-shape.spec.ts` proves the property sets match.
 */

/** `loadIntentVersionViews` (grade-intent-views.helper.ts): submit and bulk confirm. */
export class AcademicPublicationIntentVersionsDto {
  @ApiProperty({ type: String, format: 'uuid' }) assessment_id!: string;
  @ApiProperty({ type: [AcademicPublicationReviewVersionDto] })
  versions!: AcademicPublicationReviewVersionDto[];
}

/** One `computeChanges` entry of `GradeBulkDraftService.preview` (exact decimal strings). */
export class AcademicPublicationBulkPreviewChangeDto {
  @ApiProperty({ type: String, format: 'uuid' }) learner_id!: string;
  @ApiProperty({ type: 'integer', nullable: true })
  base_version!: number | null;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Exact decimal of the current version; null when none exists',
  })
  before!: string | null;
  @ApiProperty({ type: String, description: 'Exact decimal after the change' })
  after!: string;
}

/** `GradeBulkDraftService.preview`: nothing is written. */
export class AcademicPublicationBulkPreviewDto {
  @ApiProperty({ type: String, format: 'uuid' }) assessment_id!: string;
  @ApiProperty({ type: [AcademicPublicationBulkPreviewChangeDto] })
  changes!: AcademicPublicationBulkPreviewChangeDto[];
  @ApiProperty({
    type: String,
    description: 'Digest the confirm must carry (effectDigest of changes)',
  })
  preview_digest!: string;
}

/** `toGradeAppealView` (grade-appeal.helper.ts): case facts only, never the grade value. */
export class AcademicPublicationAppealViewDto {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) published_version_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) assessment_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) learner_id!: string;
  @ApiProperty({ type: String }) status!: string;
  @ApiProperty({ type: String, format: 'date-time' }) deadline_at!: string;
  @ApiProperty({ type: 'integer' }) evidence_count!: number;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  reviewer_id!: string | null;
  @ApiProperty({ type: String, nullable: true })
  decision_reason!: string | null;
  @ApiProperty({ type: String, nullable: true })
  next_review_notice!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  correction_version_id!: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) filed_at!: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  decided_at!: string | null;
}

/** One row of `GradePublishedReadService.listPublished`. */
export class AcademicPublicationPublishedItemDto {
  @ApiProperty({ type: String, format: 'uuid' }) learner_id!: string;
  @ApiProperty({ type: String, nullable: true }) learner_name!: string | null;
  @ApiProperty({ type: String, nullable: true }) class_name!: string | null;
  @ApiProperty({ type: String, format: 'uuid' }) assessment_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) grade_version_id!: string;
  @ApiProperty({ type: 'integer' }) version!: number;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Exact decimal (numeric(12,4)); null when not entered',
  })
  value!: string | null;
  @ApiProperty({ type: String, enum: ['NOT_ENTERED', 'ENTERED'] })
  value_status!: string;
  @ApiProperty({ type: String, description: 'Exact decimal (numeric(12,4))' })
  max_value!: string;
  @ApiProperty({ type: 'integer' }) projection_version!: number;
}

/** `GradePublishedReadService.listPublished`: keyset page by learner id. */
export class AcademicPublicationPublishedPageDto {
  @ApiProperty({ type: [AcademicPublicationPublishedItemDto] })
  items!: AcademicPublicationPublishedItemDto[];
  @ApiProperty({ type: String, enum: ['LIVE_KEYSET'] }) pagination!: string;
  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'Last learner id of this page; null on the last page',
  })
  next_cursor!: string | null;
}

/** `GradePublishedReadService.history`: keyset page, newest version first. */
export class AcademicPublicationHistoryPageDto {
  @ApiProperty({ type: [AcademicPublicationReviewVersionDto] })
  items!: AcademicPublicationReviewVersionDto[];
  @ApiProperty({ type: String, enum: ['LIVE_KEYSET'] }) pagination!: string;
  @ApiProperty({
    type: 'integer',
    nullable: true,
    description: 'Send as before_version for the next page; null on the last',
  })
  next_before_version!: number | null;
}

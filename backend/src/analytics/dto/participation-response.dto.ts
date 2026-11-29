import { ApiProperty } from '@nestjs/swagger';

/**
 * Response shapes of the participation collection policy, contest, indicator
 * and support-cue routes (INV-CONTRACT-023). Each class mirrors the exact
 * object its service returns (named on each class); the per-controller
 * `*.response-shape.spec.ts` proves the property sets match.
 */

/** `CollectionResult` (analytics-collection-policy.service.ts). */
export class AnalyticsCollectionPolicyResultView {
  @ApiProperty({ type: String }) collectionCode!: string;
  @ApiProperty({ type: 'integer' }) versionNo!: number;
  @ApiProperty({ type: String, enum: ['ACTIVE', 'WITHDRAWN'] })
  state!: 'ACTIVE' | 'WITHDRAWN';
  @ApiProperty({ type: Boolean }) replayed!: boolean;
  @ApiProperty({
    type: 'object',
    additionalProperties: { type: 'integer' },
    description:
      'Rows removed or reconciled per projection by this write; empty on a replay or a configure',
  })
  purged!: Record<string, number>;
}

/** `ParticipationContestsService.raiseContest`. */
export class ParticipationContestRaisedView {
  @ApiProperty({ type: String, format: 'uuid' }) contestId!: string;
}

/** `ParticipationContestsService.reviewContest` (`reviewContestState`). */
export class ParticipationContestReviewView {
  @ApiProperty({ type: String, enum: ['OPEN', 'REVIEWED'] })
  state!: 'OPEN' | 'REVIEWED';
  @ApiProperty({ type: String, enum: ['UPHELD', 'REJECTED', 'NEEDS_INFO'] })
  outcome!: 'UPHELD' | 'REJECTED' | 'NEEDS_INFO';
}

/** `Completeness` (participation-indicator.helper.ts). */
export class ParticipationIndicatorCompletenessView {
  @ApiProperty({ type: [String] }) present!: string[];
  @ApiProperty({ type: [String] }) missing!: string[];
  @ApiProperty({ type: [String] }) stale!: string[];
}

/** `IndicatorRow` (`buildIndicatorValue` plus the stored value and learner ids). */
export class ParticipationIndicatorRowView {
  @ApiProperty({ type: String, format: 'uuid' }) definitionId!: string;
  @ApiProperty({ type: 'integer' }) version!: number;
  @ApiProperty({
    type: 'integer',
    nullable: true,
    description: 'Raw count sum; null when no source has data (never zero)',
  })
  value!: number | null;
  @ApiProperty({ type: String, enum: ['COMPLETE', 'PARTIAL', 'NO_DATA'] })
  status!: 'COMPLETE' | 'PARTIAL' | 'NO_DATA';
  @ApiProperty({ type: String, format: 'date-time' }) windowStart!: string;
  @ApiProperty({ type: String, format: 'date-time' }) windowEnd!: string;
  @ApiProperty({ type: ParticipationIndicatorCompletenessView })
  completeness!: ParticipationIndicatorCompletenessView;
  @ApiProperty({ type: String, format: 'uuid' }) valueId!: string;
  @ApiProperty({ type: String, format: 'uuid' }) studentId!: string;
}

/** `IndicatorPage` (ParticipationIndicatorsService.readClassIndicators). */
export class ParticipationIndicatorPageView {
  @ApiProperty({ type: [ParticipationIndicatorRowView] })
  rows!: ParticipationIndicatorRowView[];
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  nextCursor!: string | null;
}

/** `SupportCueGenerationService.generateFromIndicatorValue`. */
export class SupportCueGeneratedView {
  @ApiProperty({ type: String, format: 'uuid' }) cueId!: string;
  @ApiProperty({ type: String, enum: ['SUGGESTED'] }) state!: 'SUGGESTED';
}

import { ApiProperty } from '@nestjs/swagger';

const OPEN_CUE_STATES = ['SUGGESTED', 'UNDER_REVIEW'] as const;
const CUE_STATES = [
  'SUGGESTED',
  'UNDER_REVIEW',
  'CONFIRMED_BY_HUMAN',
  'DISMISSED',
] as const;

/** One open cue in the human review queue (FR-005, spec API table). */
export class LmsAnalyticsSupportCueQueueRowDto {
  @ApiProperty({ format: 'uuid' })
  cueId!: string;

  @ApiProperty({ enum: OPEN_CUE_STATES })
  state!: (typeof OPEN_CUE_STATES)[number];

  @ApiProperty({ type: [String], description: 'Explainable reason codes' })
  reasonCodes!: string[];

  @ApiProperty({ type: [String], description: 'Sources the cue used' })
  sources!: string[];

  @ApiProperty({
    type: [String],
    description: 'Sources that were missing when the cue was suggested',
  })
  missingSources!: string[];

  @ApiProperty({ description: 'Limits statement shown to the reviewer' })
  limits!: string;
}

/** A page of the review queue; the open total is always disclosed. */
export class LmsAnalyticsSupportCueQueuePageDto {
  @ApiProperty({ type: [LmsAnalyticsSupportCueQueueRowDto] })
  rows!: LmsAnalyticsSupportCueQueueRowDto[];

  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  nextCursor!: string | null;

  @ApiProperty({ minimum: 0 })
  totalOpen!: number;
}

/** Result of a recorded (or replayed) human review. */
export class LmsAnalyticsSupportCueReviewResultDto {
  @ApiProperty({ enum: CUE_STATES })
  state!: (typeof CUE_STATES)[number];

  @ApiProperty({ format: 'date-time' })
  reviewedAt!: Date;
}

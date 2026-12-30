import { ApiProperty } from '@nestjs/swagger';
import {
  LMS_JOURNEY_LATENESS_CLASSIFICATIONS,
  LMS_JOURNEY_REVIEW_OUTCOMES,
} from './lms-assignment-journey.dto';

export const LMS_JOURNEY_LATENESS_REVIEW_STATES = [
  'NONE',
  'OPEN',
  'REVIEWED',
] as const;

/**
 * Feature 64 US-64.4: one append-only lateness fact version. The deciding staff id and any
 * mark are never returned; originals stay visible beside every later version.
 */
export class LmsAssignmentJourneyLatenessFactDto {
  @ApiProperty({ minimum: 1 })
  factVersion!: number;

  @ApiProperty({
    format: 'date-time',
    description: 'Authoritative server receipt instant (UTC)',
  })
  receiptAt!: string;

  @ApiProperty({
    description: 'Receipt rendered in the school time zone at recording time',
  })
  schoolLocalReceipt!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Assignment version the attempt was bound to',
  })
  versionId!: string;

  @ApiProperty({ type: Number, nullable: true })
  versionNo!: number | null;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'Extension version in force, if any',
  })
  extensionVersion!: number | null;

  @ApiProperty({ enum: LMS_JOURNEY_LATENESS_CLASSIFICATIONS })
  classification!: string;

  @ApiProperty({ enum: LMS_JOURNEY_LATENESS_REVIEW_STATES })
  reviewState!: string;

  @ApiProperty({
    type: String,
    enum: LMS_JOURNEY_REVIEW_OUTCOMES,
    nullable: true,
  })
  reviewOutcome!: string | null;

  @ApiProperty({ type: String, nullable: true })
  reasonCode!: string | null;

  @ApiProperty({ format: 'date-time' })
  recordedAt!: string;
}

export class LmsAssignmentJourneyLatenessFactPageDto {
  @ApiProperty({ type: [LmsAssignmentJourneyLatenessFactDto], maxItems: 100 })
  data!: LmsAssignmentJourneyLatenessFactDto[];

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  nextCursor!: string | null;
}

import { ApiProperty } from '@nestjs/swagger';

const RISK_ALERT_CUE_STATES = [
  'SUGGESTED',
  'UNDER_REVIEW',
  'DISMISSED',
] as const;

/**
 * FR-007: one legacy risk alert shown as a review-required cue. There is no
 * severity, risk score or risk level; the state is never CONFIRMED_BY_HUMAN.
 */
export class LmsAnalyticsRiskAlertCueRowDto {
  @ApiProperty({ format: 'uuid' })
  alertId!: string;

  @ApiProperty({ format: 'uuid' })
  studentId!: string;

  @ApiProperty({ enum: RISK_ALERT_CUE_STATES })
  state!: (typeof RISK_ALERT_CUE_STATES)[number];

  @ApiProperty({ type: [String], description: 'Explainable reason codes' })
  reasonCodes!: string[];

  @ApiProperty({ description: 'Limits statement shown to the reviewer' })
  limits!: string;

  @ApiProperty({
    enum: [true],
    description: 'Always true: a person must review',
  })
  reviewRequired!: true;

  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  createdAt!: string | null;
}

export class LmsAnalyticsRiskAlertCuePageMetaDto {
  @ApiProperty({ minimum: 1, maximum: 100 })
  limit!: number;

  @ApiProperty()
  hasMore!: boolean;

  @ApiProperty({ nullable: true, type: String })
  nextCursor!: string | null;
}

/** Keyset page of review-required alert cues (<= 100 rows). */
export class LmsAnalyticsRiskAlertCuePageDto {
  @ApiProperty({ type: [LmsAnalyticsRiskAlertCueRowDto] })
  data!: LmsAnalyticsRiskAlertCueRowDto[];

  @ApiProperty({ type: LmsAnalyticsRiskAlertCuePageMetaDto })
  meta!: LmsAnalyticsRiskAlertCuePageMetaDto;
}

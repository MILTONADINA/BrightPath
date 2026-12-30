import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  MEMBERSHIP_KINDS,
  RETAINED_HISTORY_CLASSES,
  WITHDRAW_REASON_CODES,
} from '../../common/graph-domain-persistence-policy-helper';

/** One membership a withdrawal closed (membership_end_events row). */
export class EnrolmentExitClosedMembershipView {
  @ApiProperty({ enum: MEMBERSHIP_KINDS })
  membership_kind!: string;

  @ApiProperty({ format: 'uuid' })
  membership_id!: string;

  @ApiProperty({ format: 'date-time' })
  ended_at!: string;
}

/** EnrolmentExitDto (API Requirements): the withdrawal transition and what it kept. */
export class EnrolmentExitView {
  @ApiProperty({ format: 'uuid' })
  exit_id!: string;

  @ApiProperty({ format: 'uuid' })
  enrolment_id!: string;

  @ApiPropertyOptional({
    type: String,
    format: 'date',
    description:
      'The civil day the membership ended; present when a membership was withdrawn',
  })
  ended_on?: string;

  @ApiProperty({ format: 'date-time' })
  effective_at!: string;

  @ApiProperty({ enum: WITHDRAW_REASON_CODES })
  reason_code!: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  reason_text!: string | null;

  @ApiProperty({
    enum: ['VOLUNTARY_WITHDRAWAL'],
    description:
      'Kind of exit; a voluntary withdrawal never becomes an involuntary exclusion',
  })
  exit_kind!: 'VOLUNTARY_WITHDRAWAL';

  @ApiProperty({
    type: [String],
    description:
      'Progression decisions this withdrawal implies; always empty (no probation, standing or deferral is created)',
  })
  implied_decisions!: string[];

  @ApiProperty({ type: [EnrolmentExitClosedMembershipView] })
  closed_memberships!: EnrolmentExitClosedMembershipView[];

  @ApiProperty({
    enum: RETAINED_HISTORY_CLASSES,
    isArray: true,
    description:
      'History classes the withdrawal left untouched: invoices, payments and settlements (financial), published grades (academic), audit facts and open obligations such as library loans; no transcript is issued',
  })
  retained_history!: string[];

  @ApiProperty({ format: 'date-time' })
  recorded_at!: string;
}

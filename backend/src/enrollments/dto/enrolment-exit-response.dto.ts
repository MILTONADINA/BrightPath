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

  @ApiProperty({ format: 'date-time' })
  effective_at!: string;

  @ApiProperty({ enum: WITHDRAW_REASON_CODES })
  reason_code!: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  reason_text!: string | null;

  @ApiProperty({ type: [EnrolmentExitClosedMembershipView] })
  closed_memberships!: EnrolmentExitClosedMembershipView[];

  @ApiProperty({
    enum: RETAINED_HISTORY_CLASSES,
    isArray: true,
    description: 'History classes the withdrawal left untouched',
  })
  retained_history!: string[];

  @ApiProperty({ format: 'date-time' })
  recorded_at!: string;
}

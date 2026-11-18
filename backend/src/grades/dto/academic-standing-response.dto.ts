import { ApiProperty } from '@nestjs/swagger';
import { STANDING_CODES } from '../academic-standing-decision.helper';

/**
 * Wire shape of one academic_standing_appeal_events row (FR-028): a `filed`
 * appeal or the reasoned `outcome` recorded against it. Timestamps are ISO strings.
 */
export class AcademicStandingAppealEventResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) student_id!: string;
  @ApiProperty({ format: 'uuid' }) decision_id!: string;
  @ApiProperty({ format: 'uuid' }) intent_id!: string;
  @ApiProperty({ enum: ['filed', 'outcome'] }) kind!: string;
  @ApiProperty({
    format: 'uuid',
    nullable: true,
    type: String,
    description: 'The filed appeal this outcome answers; null on a filed row',
  })
  appeal_id!: string | null;
  @ApiProperty() filed_after_deadline!: boolean;
  @ApiProperty({ nullable: true, type: String })
  deadline_exception_reason!: string | null;
  @ApiProperty({
    enum: ['upheld', 'overturned'],
    nullable: true,
    type: String,
  })
  outcome!: string | null;
  @ApiProperty({ nullable: true, type: String }) reason!: string | null;
  @ApiProperty({ format: 'uuid' }) actor_id!: string;
  @ApiProperty({ type: String, format: 'date-time' }) recorded_at!: Date;
}

/** Wire shape of one academic_standing_decisions row (FR-027). */
export class AcademicStandingDecisionResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) student_id!: string;
  @ApiProperty({ format: 'uuid' }) intent_id!: string;
  @ApiProperty() reason!: string;
  @ApiProperty() decision_no!: number;
  @ApiProperty({ enum: STANDING_CODES }) standing_code!: string;
  @ApiProperty() programme_rule_ref!: string;
  @ApiProperty() evidence_ref!: string;
  @ApiProperty({ type: String, format: 'date-time' }) notice_issued_at!: Date;
  @ApiProperty({ type: String, format: 'date-time' }) appeal_deadline!: Date;
  @ApiProperty({ format: 'uuid' }) decided_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) decided_at!: Date;
}

/** Minimum standing projection (FR-024): never carries support-plan fields. */
export class AcademicStandingProjectionResponseDto {
  @ApiProperty({ format: 'uuid' }) student_id!: string;
  @ApiProperty({ enum: STANDING_CODES }) academic_standing!: string;
  @ApiProperty({ format: 'uuid' }) decision_id!: string;
  @ApiProperty({ format: 'date-time' }) effective_at!: string;
}

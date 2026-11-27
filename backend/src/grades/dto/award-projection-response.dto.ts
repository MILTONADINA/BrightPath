import { ApiProperty } from '@nestjs/swagger';
import { AWARD_RULE_VALUES } from '../award-projection.helper';

/** Wire shape of one award_rule_versions row (FR-021). Timestamps are ISO strings. */
export class AwardRuleVersionResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) intent_id!: string;
  @ApiProperty() award_code!: string;
  @ApiProperty() rule_version_no!: number;
  @ApiProperty({ enum: AWARD_RULE_VALUES.eligibility }) eligibility!: string;
  @ApiProperty({ enum: AWARD_RULE_VALUES.exclusions }) exclusions!: string;
  @ApiProperty({ enum: AWARD_RULE_VALUES.ties }) ties!: string;
  @ApiProperty({ enum: AWARD_RULE_VALUES.correction }) correction!: string;
  @ApiProperty({ enum: AWARD_RULE_VALUES.consent }) consent!: string;
  @ApiProperty({ enum: AWARD_RULE_VALUES.audience }) audience!: string;
  @ApiProperty({ enum: AWARD_RULE_VALUES.publication }) publication!: string;
  @ApiProperty({ format: 'uuid' }) approved_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) approved_at!: Date;
}

/** Wire shape of one award_projections row (FR-021): recognised or withheld. */
export class AwardProjectionResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) student_id!: string;
  @ApiProperty({ format: 'uuid' }) decision_id!: string;
  @ApiProperty({ format: 'uuid' }) intent_id!: string;
  @ApiProperty({ enum: ['recognised', 'withheld'] }) outcome!: string;
  @ApiProperty() award_code!: string;
  @ApiProperty() rule_version_no!: number;
  @ApiProperty({ enum: AWARD_RULE_VALUES.audience }) audience!: string;
  @ApiProperty() projection_no!: number;
  @ApiProperty({
    enum: ['no_approved_award', 'consent_not_granted'],
    nullable: true,
    type: String,
  })
  withheld_reason!: string | null;
  @ApiProperty() published!: boolean;
  @ApiProperty({ format: 'uuid' }) created_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
}

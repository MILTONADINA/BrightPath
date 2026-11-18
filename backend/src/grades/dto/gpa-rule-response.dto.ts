import { ApiProperty } from '@nestjs/swagger';
import type { Prisma } from '@prisma/client';
import {
  GPA_RULE_VALUES,
  type GpaRuleVersion,
} from '../gpa-rule-completeness.helper';

/** FR-007: every GPA treatment element, each a closed-vocabulary value. */
export class GpaRuleTreatmentsResponseDto {
  @ApiProperty({ enum: GPA_RULE_VALUES.publication_states })
  publication_states!: string;
  @ApiProperty({ enum: GPA_RULE_VALUES.periods }) periods!: string;
  @ApiProperty({ enum: GPA_RULE_VALUES.attempted_vs_earned })
  attempted_vs_earned!: string;
  @ApiProperty({ enum: GPA_RULE_VALUES.transfer }) transfer!: string;
  @ApiProperty({ enum: GPA_RULE_VALUES.failed }) failed!: string;
  @ApiProperty({ enum: GPA_RULE_VALUES.withdrawn }) withdrawn!: string;
  @ApiProperty({ enum: GPA_RULE_VALUES.incomplete }) incomplete!: string;
  @ApiProperty({ enum: GPA_RULE_VALUES.repeats }) repeats!: string;
  @ApiProperty({ enum: GPA_RULE_VALUES.amnesty }) amnesty!: string;
  @ApiProperty({ enum: GPA_RULE_VALUES.programme_change })
  programme_change!: string;
  @ApiProperty({ enum: GPA_RULE_VALUES.rounding }) rounding!: string;
}

/** Wire shape of one gpa_rule_versions row (activation and its idempotent replay). */
export class GpaRuleVersionRowResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty() version_no!: number;
  @ApiProperty({ format: 'uuid' }) intent_id!: string;
  /** Stored jsonb; written only after the FR-008 completeness check. */
  @ApiProperty({ type: GpaRuleTreatmentsResponseDto })
  treatments!: Prisma.JsonValue;
  @ApiProperty({ format: 'uuid' }) created_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
}

/** The complete GPA rule in force (FR-008). */
export class GpaRuleCurrentResponseDto {
  @ApiProperty() version_no!: number;
  /** requireCompleteRule refuses (422) unless every element is stated. */
  @ApiProperty({ type: GpaRuleTreatmentsResponseDto })
  treatments!: GpaRuleVersion['treatments'];
}

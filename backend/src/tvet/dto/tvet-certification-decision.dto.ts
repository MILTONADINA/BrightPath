import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';
import { InstitutionRulesLeafDto } from '../../institution-rules/dto/institution-rules-common.dto';

/**
 * Feature 62 FR-007 (BP-BLUEPRINT-0499-001): record the certification decision
 * of one competency assessment under the EXACT certification rule version the
 * caller selects. There is no default rule: the version id is required, and a
 * version of another programme, leaf or tenant refuses.
 */
export class InstitutionRulesCertificationDecisionDto extends InstitutionRulesLeafDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent id (idempotency).',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    format: 'uuid',
    description:
      "The exact certification rule version of the assessed unit's programme.",
  })
  @IsUUID()
  certification_rule_version_id!: string;
}

export class InstitutionRulesCertificationDecisionResponseDto {
  @ApiProperty({ format: 'uuid' })
  assessment_id!: string;

  @ApiProperty({ format: 'uuid' })
  organization_id!: string;

  @ApiProperty({ format: 'uuid' })
  certification_rule_version_id!: string;

  @ApiProperty({ format: 'uuid' })
  regulator_authority_version_id!: string;

  @ApiProperty({ format: 'uuid' })
  accreditor_vocabulary_version_id!: string;

  @ApiProperty({ enum: ['awarded', 'not_awarded', 'evidence_missing'] })
  outcome!: 'awarded' | 'not_awarded' | 'evidence_missing';

  @ApiProperty({
    type: String,
    nullable: true,
    description:
      'The rule version award / not-awarded term; null when evidence is missing.',
  })
  result_term!: string | null;

  @ApiProperty({
    type: [String],
    description: 'Evidence components that were absent.',
  })
  missing_evidence!: string[];

  @ApiProperty({ type: String, format: 'date-time' })
  decided_at!: string;

  @ApiProperty({ description: 'True when the same intent was replayed.' })
  replayed!: boolean;
}

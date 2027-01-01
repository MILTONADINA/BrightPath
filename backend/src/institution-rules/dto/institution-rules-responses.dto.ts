import { ApiPropertyOptional, ApiProperty } from '@nestjs/swagger';
import {
  InstitutionRulesCompetencyDto,
  InstitutionRulesCompositionRuleDto,
  InstitutionRulesResultTermDto,
} from './institution-rules-tvet.dto';
import {
  InstitutionRulesAttachmentDto,
  InstitutionRulesCreditDto,
  InstitutionRulesDurationDto,
  InstitutionRulesGradingDto,
  InstitutionRulesPracticalDto,
} from './institution-rules-curriculum.dto';

/** Fields every immutable version row returns. */
export class InstitutionRulesVersionBaseResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  organization_id!: string;

  @ApiProperty({ minimum: 1 })
  version_no!: number;

  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  supersedes_id!: string | null;

  @ApiProperty()
  source_document_ref!: string;

  @ApiProperty({ format: 'date-time' })
  created_at!: string;

  @ApiProperty({
    description: 'True when the intent replayed a stored version.',
  })
  replayed!: boolean;
}

export class InstitutionRulesVocabularyVersionResponseDto extends InstitutionRulesVersionBaseResponseDto {
  @ApiProperty({ format: 'uuid' })
  accreditor_id!: string;

  @ApiProperty()
  accreditor_name!: string;

  @ApiProperty({ type: [InstitutionRulesCompetencyDto] })
  competencies!: InstitutionRulesCompetencyDto[];

  @ApiProperty({ type: [InstitutionRulesResultTermDto] })
  result_terms!: InstitutionRulesResultTermDto[];

  @ApiPropertyOptional({
    format: 'date',
    description: 'Date of the source document, as the school recorded it.',
    nullable: true,
    type: String,
  })
  source_document_date?: string | null;
}

export class InstitutionRulesRegulatorVersionResponseDto extends InstitutionRulesVersionBaseResponseDto {
  @ApiProperty({ format: 'uuid' })
  regulator_id!: string;

  @ApiProperty()
  regulator_name!: string;

  @ApiProperty()
  jurisdiction_country!: string;

  @ApiProperty({ format: 'date' })
  effective_from!: string;

  @ApiPropertyOptional({
    format: 'date',
    description: 'Date of the source document, as the school recorded it.',
    nullable: true,
    type: String,
  })
  source_document_date?: string | null;
}

export class InstitutionRulesCertificationVersionResponseDto extends InstitutionRulesVersionBaseResponseDto {
  @ApiProperty({ format: 'uuid' })
  programme_id!: string;

  @ApiProperty({ format: 'uuid' })
  regulator_authority_version_id!: string;

  @ApiProperty({ format: 'uuid' })
  accreditor_vocabulary_version_id!: string;

  @ApiProperty({ type: InstitutionRulesCompositionRuleDto })
  composition_rule!: InstitutionRulesCompositionRuleDto;

  @ApiPropertyOptional({
    format: 'date',
    description: 'Date of the source document, as the school recorded it.',
    nullable: true,
    type: String,
  })
  source_document_date?: string | null;
}

export class InstitutionRulesCurriculumVersionResponseDto extends InstitutionRulesVersionBaseResponseDto {
  @ApiProperty({ format: 'uuid' })
  programme_id!: string;

  @ApiProperty({ type: InstitutionRulesDurationDto })
  duration!: InstitutionRulesDurationDto;

  @ApiProperty({ type: InstitutionRulesCreditDto })
  credit!: InstitutionRulesCreditDto;

  @ApiProperty({ type: InstitutionRulesGradingDto })
  grading!: InstitutionRulesGradingDto;

  @ApiProperty({ type: InstitutionRulesPracticalDto })
  practical!: InstitutionRulesPracticalDto;

  @ApiProperty({ type: InstitutionRulesAttachmentDto })
  attachment!: InstitutionRulesAttachmentDto;
}

export class InstitutionRulesVocabularyPageDto {
  @ApiProperty({ type: [InstitutionRulesVocabularyVersionResponseDto] })
  items!: InstitutionRulesVocabularyVersionResponseDto[];

  @ApiProperty({ nullable: true, type: String })
  next_cursor!: string | null;

  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';
}

export class InstitutionRulesRegulatorPageDto {
  @ApiProperty({ type: [InstitutionRulesRegulatorVersionResponseDto] })
  items!: InstitutionRulesRegulatorVersionResponseDto[];

  @ApiProperty({ nullable: true, type: String })
  next_cursor!: string | null;

  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';
}

export class InstitutionRulesCertificationPageDto {
  @ApiProperty({ type: [InstitutionRulesCertificationVersionResponseDto] })
  items!: InstitutionRulesCertificationVersionResponseDto[];

  @ApiProperty({ nullable: true, type: String })
  next_cursor!: string | null;

  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';
}

export class InstitutionRulesCurriculumPageDto {
  @ApiProperty({ type: [InstitutionRulesCurriculumVersionResponseDto] })
  items!: InstitutionRulesCurriculumVersionResponseDto[];

  @ApiProperty({ nullable: true, type: String })
  next_cursor!: string | null;

  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';
}

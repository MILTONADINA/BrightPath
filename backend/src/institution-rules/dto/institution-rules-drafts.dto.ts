import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsDateString,
  IsIn,
  IsString,
  IsUUID,
  Length,
  Matches,
} from 'class-validator';
import {
  InstitutionRulesCertificationVersionDto,
  InstitutionRulesRegulatorVersionDto,
  InstitutionRulesVocabularyVersionDto,
} from './institution-rules-tvet.dto';

const DOCUMENT_DATE = {
  format: 'date',
  description: 'Date of the source document.',
} as const;

/** J160 AC3: the document's own date is part of every draft. */
export class InstitutionRulesRegulatorDraftDto extends InstitutionRulesRegulatorVersionDto {
  @ApiProperty(DOCUMENT_DATE)
  @IsDateString({ strict: true })
  source_document_date!: string;
}

export class InstitutionRulesVocabularyDraftDto extends InstitutionRulesVocabularyVersionDto {
  @ApiProperty(DOCUMENT_DATE)
  @IsDateString({ strict: true })
  source_document_date!: string;
}

export class InstitutionRulesCertificationDraftDto extends InstitutionRulesCertificationVersionDto {
  @ApiProperty(DOCUMENT_DATE)
  @IsDateString({ strict: true })
  source_document_date!: string;
}

/** The second person names the draft that was reviewed. */
export class InstitutionRulesDraftPublicationDto {
  @ApiProperty({ format: 'uuid', description: 'Leaf school (ADR-006).' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ format: 'uuid', description: 'One id for one act.' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ description: 'draft_digest of the draft that was read.' })
  @IsString()
  @Matches(/^[0-9a-f]{64}$/)
  draft_digest!: string;
}

export const DRAFT_ENDINGS = ['rejected', 'withdrawn'] as const;
export type DraftEnding = (typeof DRAFT_ENDINGS)[number];

/** Rejected by a second person, or withdrawn by the author. */
export class InstitutionRulesDraftEndingDto extends InstitutionRulesDraftPublicationDto {
  @ApiProperty({ enum: DRAFT_ENDINGS })
  @IsIn(DRAFT_ENDINGS)
  outcome!: DraftEnding;

  @ApiProperty({ maxLength: 500 })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(1, 500)
  reason!: string;
}

export class InstitutionRulesDraftResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  organization_id!: string;

  @ApiProperty({ format: 'uuid' })
  subject_id!: string;

  @ApiProperty()
  subject_name!: string;

  @ApiProperty()
  base_version_no!: number;

  @ApiProperty()
  source_document_ref!: string;

  @ApiProperty({ format: 'date' })
  source_document_date!: string;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description: 'What the version will record.',
  })
  content!: Record<string, unknown>;

  @ApiProperty()
  draft_digest!: string;

  @ApiProperty({ format: 'date-time' })
  created_at!: string;

  @ApiProperty({ description: 'The caller drafted it and cannot publish it.' })
  authored_by_caller!: boolean;

  @ApiProperty({
    description:
      'False once a newer draft or version exists: it can only be withdrawn.',
  })
  current!: boolean;

  @ApiProperty({ format: 'uuid', description: 'The caller.' })
  acted_by!: string;
}

export class InstitutionRulesDraftPageDto {
  @ApiProperty({ type: [InstitutionRulesDraftResponseDto] })
  items!: InstitutionRulesDraftResponseDto[];

  @ApiPropertyOptional({ type: String, nullable: true })
  next_cursor!: string | null;

  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';
}

export class InstitutionRulesDraftOutcomeDto {
  @ApiProperty({ format: 'uuid' })
  draft_id!: string;

  @ApiProperty({ enum: ['published', ...DRAFT_ENDINGS] })
  outcome!: 'published' | DraftEnding;

  @ApiPropertyOptional({ format: 'uuid', nullable: true, type: String })
  version_id!: string | null;

  @ApiPropertyOptional({ nullable: true, type: Number })
  version_no!: number | null;

  @ApiProperty({ format: 'uuid' })
  organization_id!: string;

  @ApiProperty({ format: 'uuid', description: 'The caller.' })
  acted_by!: string;

  @ApiProperty()
  replayed!: boolean;
}

export class InstitutionRulesProgrammeChoiceDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;
}

export class InstitutionRulesProgrammeChoicePageDto {
  @ApiProperty({ type: [InstitutionRulesProgrammeChoiceDto] })
  items!: InstitutionRulesProgrammeChoiceDto[];

  @ApiPropertyOptional({ type: String, nullable: true })
  next_cursor!: string | null;

  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';
}

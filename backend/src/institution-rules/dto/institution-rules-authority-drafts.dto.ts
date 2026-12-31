import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsString, IsUUID, Matches } from 'class-validator';
import {
  InstitutionRulesRegulatorVersionDto,
  InstitutionRulesVocabularyVersionDto,
} from './institution-rules-tvet.dto';

/** J160-AUTHORITY-DATA AC3: the document's own date is part of every draft. */
export class InstitutionRulesRegulatorDraftDto extends InstitutionRulesRegulatorVersionDto {
  @ApiProperty({ format: 'date', description: 'Date of the source document.' })
  @IsDateString({ strict: true })
  source_document_date!: string;
}

export class InstitutionRulesVocabularyDraftDto extends InstitutionRulesVocabularyVersionDto {
  @ApiProperty({ format: 'date', description: 'Date of the source document.' })
  @IsDateString({ strict: true })
  source_document_date!: string;
}

/** The publisher names the draft that was reviewed. */
export class InstitutionRulesDraftPublicationDto {
  @ApiProperty({ format: 'uuid', description: 'Leaf school (ADR-006).' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ description: 'draft_digest of the draft that was read.' })
  @IsString()
  @Matches(/^[0-9a-f]{64}$/)
  draft_digest!: string;
}

export class InstitutionRulesAuthorityDraftResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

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
    description:
      'What the version will record: the country and effective date, or the competencies and result terms.',
  })
  content!: Record<string, unknown>;

  @ApiProperty()
  draft_digest!: string;

  @ApiProperty({ format: 'date-time' })
  created_at!: string;

  @ApiProperty({ description: 'The caller drafted it and cannot publish it.' })
  authored_by_caller!: boolean;

  @ApiProperty({
    description: 'False once a newer version was published: draft again.',
  })
  current!: boolean;
}

export class InstitutionRulesAuthorityDraftPageDto {
  @ApiProperty({ type: [InstitutionRulesAuthorityDraftResponseDto] })
  items!: InstitutionRulesAuthorityDraftResponseDto[];

  @ApiPropertyOptional({ type: String, nullable: true })
  next_cursor!: string | null;

  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';
}

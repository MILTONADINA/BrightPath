import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import {
  REPORT_CARD_LOCALES,
  REPORT_CARD_TEMPLATE,
} from '../report-card-issue-policy.helper';

const FIELD_NAME = /^[a-z_]{1,40}$/;

/**
 * Issue one content-addressed report card (FR-030, FR-031). The body names the
 * learner, term, cohort, template, locale and the optional approved fields; it
 * carries no document, PDF or value: the server renders from published sources.
 */
export class RecordBoundariesIssueReportCardDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent; a replay returns the same issue',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid', description: 'students.id of the learner' })
  @IsUUID()
  student_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'terms.id of the reporting period',
  })
  @IsUUID()
  term_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Cohort (class section) the grades were published for',
  })
  @IsUUID()
  class_section_id!: string;

  @ApiProperty({ enum: [REPORT_CARD_TEMPLATE.id] })
  @IsIn([REPORT_CARD_TEMPLATE.id])
  template_id!: string;

  @ApiProperty({ enum: REPORT_CARD_LOCALES })
  @IsIn([...REPORT_CARD_LOCALES])
  locale!: string;

  @ApiPropertyOptional({
    type: [String],
    maxItems: 20,
    description:
      'Optional approved fields; rank, position and GPA fields are refused',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @ArrayUnique()
  @IsString({ each: true })
  @Matches(FIELD_NAME, { each: true })
  fields?: string[];
}

/** Reissue a current report card by correction (FR-032). */
export class RecordBoundariesReissueReportCardDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent; a replay returns the same reissue',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    minLength: 1,
    maxLength: 500,
    description: 'Why the report card is reissued',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  @Matches(/\S/, { message: 'reason must not be blank' })
  reason!: string;

  @ApiProperty({ enum: REPORT_CARD_LOCALES })
  @IsIn([...REPORT_CARD_LOCALES])
  locale!: string;

  @ApiPropertyOptional({ type: [String], maxItems: 20 })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @ArrayUnique()
  @IsString({ each: true })
  @Matches(FIELD_NAME, { each: true })
  fields?: string[];
}

export class RecordBoundariesReportCardIssuesQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  term_id?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Last id of the previous page',
  })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}

export class RecordBoundariesReportCardDeliveryDto {
  @ApiProperty() channel!: string;
  @ApiProperty({ enum: ['PENDING', 'SENT', 'FAILED'] }) state!: string;
  @ApiProperty({ type: String, nullable: true }) failure_code!: string | null;
  @ApiProperty({ format: 'date-time' }) recorded_at!: string;
}

export class RecordBoundariesReportCardIssueDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) student_id!: string;
  @ApiProperty({ format: 'uuid' }) term_id!: string;
  @ApiProperty({ format: 'uuid' }) class_section_id!: string;
  @ApiProperty({ description: 'sha256 content address of the issued document' })
  content_digest!: string;
  @ApiProperty({
    type: [String],
    description: 'sha256 of each exact published grade version',
  })
  source_digests!: string[];
  @ApiProperty() policy_digest!: string;
  @ApiProperty() template_id!: string;
  @ApiProperty() template_hash!: string;
  @ApiProperty() locale!: string;
  @ApiProperty({ type: [String] }) fields!: string[];
  @ApiProperty({
    enum: ['PUBLISHED'],
    description: 'Publication state; independent of delivery',
  })
  publication_state!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  supersedes_id!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  superseded_by_id!: string | null;
  @ApiProperty({
    description: 'True only for the current issue of its lineage',
  })
  is_current!: boolean;
  @ApiProperty({ type: String, nullable: true }) reason!: string | null;
  @ApiProperty({ format: 'date-time' }) issued_at!: string;
  @ApiProperty({
    type: 'object',
    nullable: true,
    additionalProperties: true,
    description: 'Rendered document; present only for the current issue',
  })
  document!: Record<string, unknown> | null;
  @ApiProperty({
    type: [RecordBoundariesReportCardDeliveryDto],
    description: 'Per-channel delivery state, separate from publication',
  })
  deliveries!: RecordBoundariesReportCardDeliveryDto[];
}

export class RecordBoundariesReportCardIssuePageDto {
  @ApiProperty({ type: [RecordBoundariesReportCardIssueDto] })
  items!: RecordBoundariesReportCardIssueDto[];
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) next_cursor!:
    string | null;
}

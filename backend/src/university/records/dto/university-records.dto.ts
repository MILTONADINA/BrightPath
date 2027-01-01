import {
  ApiProperty,
  ApiPropertyOptional,
  IntersectionType,
  OmitType,
} from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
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
  InstitutionRulesDraftEndingDto,
  InstitutionRulesDraftPublicationDto,
} from '../../../institution-rules/dto/institution-rules-drafts.dto';
import { RECORD_FAMILIES, type RecordFamily } from '../records.families';

const KEY = /^[A-Za-z0-9._-]{1,64}$/;

export class UniversityRecordFamilyDto {
  @ApiProperty({ enum: RECORD_FAMILIES })
  @IsIn(RECORD_FAMILIES)
  family!: RecordFamily;
}

/** Only the fields of the named family are read; the server checks each. */
export class UniversityRecordDraftDto extends UniversityRecordFamilyDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ maxLength: 500, description: 'The document it rests on.' })
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  source_document_ref!: string;

  @ApiProperty({ format: 'date' })
  @IsDateString({ strict: true })
  source_document_date!: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  staff_id?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Matches(KEY)
  programme_key?: string;

  @ApiPropertyOptional({ format: 'date' })
  @IsOptional()
  @IsDateString({ strict: true })
  effective_from?: string;

  @ApiPropertyOptional({ format: 'date' })
  @IsOptional()
  @IsDateString({ strict: true })
  effective_to?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Matches(KEY)
  provider_code?: string;

  @ApiPropertyOptional({ format: 'date' })
  @IsOptional()
  @IsDateString({ strict: true })
  admitted_from?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  student_id?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(64)
  course_key?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  passed?: boolean;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  course_version_id?: string;
}

export class UniversityRecordPublicationDto extends IntersectionType(
  InstitutionRulesDraftPublicationDto,
  UniversityRecordFamilyDto,
) {}

export class UniversityRecordEndingDto extends IntersectionType(
  InstitutionRulesDraftEndingDto,
  UniversityRecordFamilyDto,
) {}

export class UniversityRecordWithdrawalDto extends IntersectionType(
  OmitType(InstitutionRulesDraftEndingDto, [
    'draft_digest',
    'outcome',
  ] as const),
  UniversityRecordFamilyDto,
) {}

export class UniversityRecordListQueryDto extends UniversityRecordFamilyDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(64)
  cursor?: string;
}

export const RECORD_CHOICE_KINDS = [
  'staff',
  'students',
  'programmes',
  'courses',
  'requirements',
] as const;

export class UniversityRecordChoiceQueryDto extends UniversityRecordListQueryDto {
  @ApiProperty({ enum: RECORD_CHOICE_KINDS })
  @IsIn(RECORD_CHOICE_KINDS)
  kind!: (typeof RECORD_CHOICE_KINDS)[number];
}

export class UniversityRecordViewDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  subject_name!: string;

  @ApiProperty({ type: 'object', additionalProperties: true })
  content!: Record<string, unknown>;

  @ApiProperty()
  source_document_ref!: string;

  @ApiProperty()
  withdrawn!: boolean;
}

export class UniversityRecordPageDto {
  @ApiProperty({ type: [UniversityRecordViewDto] })
  items!: UniversityRecordViewDto[];

  @ApiPropertyOptional({ type: String, nullable: true })
  next_cursor!: string | null;

  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';
}

export class UniversityRecordWithdrawnDto {
  @ApiProperty({ format: 'uuid' })
  record_id!: string;

  @ApiProperty({ format: 'uuid' })
  organization_id!: string;

  @ApiProperty()
  withdrawn!: boolean;
}

export class UniversityRecordChoiceDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiPropertyOptional({ type: [String] })
  prerequisites?: string[];
}

export class UniversityRecordChoicePageDto {
  @ApiProperty({ type: [UniversityRecordChoiceDto] })
  items!: UniversityRecordChoiceDto[];

  @ApiPropertyOptional({ type: String, nullable: true })
  next_cursor!: string | null;

  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';
}

export class UniversityRecordSchoolDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ enum: RECORD_FAMILIES, isArray: true })
  families!: RecordFamily[];
}

export class UniversityRecordSchoolListDto {
  @ApiProperty({ type: [UniversityRecordSchoolDto] })
  items!: UniversityRecordSchoolDto[];
}

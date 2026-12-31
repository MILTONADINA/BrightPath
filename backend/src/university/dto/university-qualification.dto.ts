import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsDate,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import {
  GRADE_STATES,
  QUALIFICATION_FAMILIES,
  QUALIFICATION_STATES,
  SOURCE_KINDS,
} from '../qualifications/qualification-contract';

export class QualificationFamilyParamsDto {
  @ApiProperty({ enum: QUALIFICATION_FAMILIES })
  @IsIn(QUALIFICATION_FAMILIES)
  family!: (typeof QUALIFICATION_FAMILIES)[number];
}
export class QualificationPageQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
  @ApiPropertyOptional() @IsOptional() @IsUUID() cursor?: string;
}
export class QualificationSubjectQueryDto extends QualificationPageQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsUUID() programme_id?: string;
  @ApiPropertyOptional() @IsOptional() @IsUUID() subject_id?: string;
}
export class QualificationProgrammeQueryDto {
  @ApiProperty() @IsUUID() programme_id!: string;
}
export class QualificationDraftListQueryDto extends QualificationPageQueryDto {
  @ApiProperty() @IsUUID() programme_id!: string;
}
export class QualificationFactListQueryDto extends QualificationDraftListQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsUUID() subject_id?: string;
}

class QualificationRecordDto {
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(128) intent_id!: string;
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(500) reason!: string;
  @ApiProperty({ type: [String], maxItems: 100 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @IsString({ each: true })
  @MinLength(1, { each: true })
  @MaxLength(256, { each: true })
  evidence!: string[];
}
export class QualificationPolicyPublishDto extends QualificationRecordDto {
  @ApiProperty() @IsUUID() draft_id!: string;
}
export class QualificationPolicyDraftDto extends QualificationRecordDto {
  @ApiProperty() @IsUUID() programme_id!: string;
  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsUUID()
  base_id?: string | null;
  @ApiProperty({ type: [String], maxItems: 100 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ArrayUnique()
  @IsString({ each: true })
  @MinLength(1, { each: true })
  @MaxLength(128, { each: true })
  codes!: string[];
  @ApiProperty({ type: String, format: 'date-time' })
  @Type(() => Date)
  @IsDate()
  effective_from!: Date;
  @ApiProperty({ type: String, format: 'date-time' })
  @Type(() => Date)
  @IsDate()
  effective_to!: Date;
}
export class QualificationFactDto extends QualificationRecordDto {
  @ApiProperty() @IsUUID() programme_id!: string;
  @ApiProperty() @IsUUID() subject_id!: string;
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(128) criterion!: string;
  @ApiProperty({ enum: QUALIFICATION_STATES })
  @IsIn(QUALIFICATION_STATES)
  state!: (typeof QUALIFICATION_STATES)[number];
  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsUUID()
  supersedes_id?: string | null;
  @ApiProperty({ type: String, format: 'date-time' })
  @Type(() => Date)
  @IsDate()
  effective_to!: Date;
  @ApiPropertyOptional({ enum: SOURCE_KINDS })
  @IsOptional()
  @IsIn(SOURCE_KINDS)
  source_kind?: (typeof SOURCE_KINDS)[number];
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  source_id?: string;
  @ApiPropertyOptional({ minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  source_version?: number;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() passed?: boolean;
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  transfer_corrected?: boolean;
  @ApiPropertyOptional({ enum: GRADE_STATES })
  @IsOptional()
  @IsIn(GRADE_STATES)
  grade_state?: (typeof GRADE_STATES)[number];
  @ApiPropertyOptional({ minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  rule_version?: number;
  @ApiPropertyOptional({
    description:
      'Waiver: the published course rule it answers, from the rule choices',
  })
  @IsOptional()
  @IsUUID()
  rule_id?: string;
  @ApiPropertyOptional() @IsOptional() @IsUUID() evidence_id?: string;
}

export class QualificationPolicyViewDto {
  @ApiProperty() id!: string;
  @ApiProperty() version!: number;
  @ApiProperty({ type: [String] }) codes!: string[];
  @ApiProperty({ format: 'date-time' }) effective_from!: Date;
  @ApiProperty({ format: 'date-time' }) effective_to!: Date;
}
export class QualificationDraftViewDto extends QualificationPolicyViewDto {
  @ApiProperty() reason!: string;
  @ApiProperty() drafted_by_you!: boolean;
  @ApiProperty() publishable!: boolean;
}
export class QualificationDraftPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [QualificationDraftViewDto] })
  data!: QualificationDraftViewDto[];
  @ApiProperty({ type: String, nullable: true }) head_id!: string | null;
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
}
export class QualificationFactViewDto {
  @ApiProperty() id!: string;
  @ApiProperty() subject_id!: string;
  @ApiProperty() criterion!: string;
  @ApiProperty({ description: 'Waiver: the course it is for; else empty' })
  rule_course_key!: string;
  @ApiProperty() version!: number;
  @ApiProperty() state!: string;
  @ApiProperty({ format: 'date-time' }) effective_to!: Date;
  @ApiProperty() reason!: string;
}
export class QualificationFactPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [QualificationFactViewDto] })
  data!: QualificationFactViewDto[];
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
}
export class QualificationChoiceDto {
  @ApiProperty() id!: string;
  @ApiProperty() label!: string;
  @ApiPropertyOptional({ description: 'Rule choice: its course' })
  course_key?: string;
  @ApiPropertyOptional({
    type: [String],
    description: 'Rule choice: the prerequisites that can be waived',
  })
  prerequisites?: string[];
}
export class QualificationChoicePageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [QualificationChoiceDto] })
  data!: QualificationChoiceDto[];
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
}

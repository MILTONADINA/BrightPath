import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { TVET_DURATION_UNITS } from '../competency/tvet-competency-hours';
import { TVET_AWARD_DECISIONS } from '../competency/tvet-competency-award';

export class TvetCompetencySchoolQueryDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Leaf school the request is scoped to',
  })
  @IsUUID()
  organization_id!: string;

  @ApiPropertyOptional({ minimum: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  page?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

/** A live keyset list: no page or offset parameter. */
export class TvetCompetencyAccommodationListQueryDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Leaf school the request is scoped to',
  })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  unit_version_id!: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'next_cursor of the previous page',
  })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}

export class TvetCompetencyProgressQueryDto extends TvetCompetencySchoolQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  program_id!: string;
}

export class TvetCompetencyHoursDto {
  @ApiProperty() @IsString() @Length(1, 100) component_key!: string;
  @ApiProperty({ minimum: 0 })
  @IsNumber()
  @Min(0)
  @Max(100000)
  required!: number;
  @ApiProperty({ enum: TVET_DURATION_UNITS })
  @IsIn([...TVET_DURATION_UNITS])
  unit!: (typeof TVET_DURATION_UNITS)[number];
  @ApiProperty({ format: 'uuid' }) @IsUUID() source_rule_version_id!: string;
}

export class TvetCompetencyEvidenceDto {
  @ApiProperty() @IsString() @Length(1, 100) component_key!: string;
  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @Length(1, 100, { each: true })
  evidence_forms!: string[];
}

export class TvetCompetencyProvenanceDto {
  @ApiProperty() @IsString() @Length(1, 200) source!: string;
  @ApiProperty() @IsString() @Length(1, 200) reference!: string;
}

export class TvetCompetencyCreateUnitVersionDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() organization_id!: string;
  @ApiProperty({ format: 'uuid' }) @IsUUID() rule_version_id!: string;
  @ApiProperty({ format: 'uuid' }) @IsUUID() intent_id!: string;

  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  @Length(1, 1000, { each: true })
  learning_outcomes!: string[];

  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @Length(1, 100, { each: true })
  components!: string[];

  @ApiProperty({ type: [TvetCompetencyEvidenceDto] })
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => TvetCompetencyEvidenceDto)
  required_evidence!: TvetCompetencyEvidenceDto[];

  @ApiPropertyOptional({
    type: [TvetCompetencyHoursDto],
    nullable: true,
    description: 'Omit when no duration rule exists; nothing is defaulted',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => TvetCompetencyHoursDto)
  hours?: TvetCompetencyHoursDto[] | null;

  @ApiPropertyOptional({
    type: TvetCompetencyProvenanceDto,
    description: 'Required; a missing provenance is refused',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => TvetCompetencyProvenanceDto)
  provenance?: TvetCompetencyProvenanceDto;

  @ApiPropertyOptional({
    maximum: 2147483647,
    nullable: true,
    minimum: 1,
    description: 'Latest version number, or null for the first version',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(2147483647)
  base_version?: number | null;
}

export class TvetCompetencyCreateProgrammeReferenceDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() organization_id!: string;
  @ApiProperty({ format: 'uuid' }) @IsUUID() unit_version_id!: string;
  @ApiProperty({ format: 'uuid' }) @IsUUID() intent_id!: string;
}

export class TvetCompetencyOpenAttemptDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() organization_id!: string;
  @ApiProperty({ format: 'uuid' }) @IsUUID() unit_version_id!: string;
  @ApiProperty({ format: 'uuid' }) @IsUUID() intent_id!: string;
  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  @Length(1, 100, { each: true })
  safety_confirmations!: string[];
}

export class TvetCompetencyRecordOutcomeDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() organization_id!: string;
  @ApiProperty({ format: 'uuid' }) @IsUUID() intent_id!: string;
  @ApiProperty() @IsString() @Length(1, 100) component_key!: string;
  @ApiProperty({ description: 'Exact accreditor vocabulary value' })
  @IsString()
  @Length(1, 100)
  value!: string;
  @ApiProperty() @IsString() @Length(1, 100) evidence_form!: string;

  @ApiProperty({ type: [String], description: 'Evidence references (ids)' })
  @IsArray()
  @ArrayMaxSize(50)
  @IsUUID('all', { each: true })
  evidence_refs!: string[];

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  accommodation_id?: string;
}

export class TvetCompetencyApproveAccommodationDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() organization_id!: string;
  @ApiProperty({ format: 'uuid' }) @IsUUID() intent_id!: string;
  @ApiProperty({ format: 'uuid' }) @IsUUID() student_id!: string;
  @ApiProperty({ format: 'uuid' }) @IsUUID() unit_version_id!: string;
  @ApiProperty({ format: 'uuid' }) @IsUUID() rule_version_id!: string;
  @ApiProperty() @IsString() @Length(1, 100) accommodation_key!: string;
  @ApiProperty() @IsString() @Length(1, 200) approval_reference!: string;
  @ApiProperty() @IsBoolean() withdrawn!: boolean;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  supersedes?: string;
}

export class TvetCompetencyAwardDecisionDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() organization_id!: string;
  @ApiProperty({ format: 'uuid' }) @IsUUID() intent_id!: string;
  @ApiProperty({ format: 'uuid' }) @IsUUID() program_id!: string;
  @ApiProperty({ format: 'uuid' }) @IsUUID() rule_version_id!: string;
  @ApiProperty({ enum: TVET_AWARD_DECISIONS })
  @IsIn([...TVET_AWARD_DECISIONS])
  decision!: (typeof TVET_AWARD_DECISIONS)[number];
  @ApiProperty() @IsString() @Length(1, 2000) reason!: string;

  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'Latest decision id, or null for the first',
  })
  @IsOptional()
  @IsUUID()
  base_decision_id?: string | null;
}

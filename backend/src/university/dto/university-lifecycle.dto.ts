import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import type { Prisma } from '@prisma/client';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsDate,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { POLICY_FAMILIES as RESEARCH_FAMILIES } from '../examination-policies/policy-values.helper';
import { POLICY_FAMILIES as REGISTRATION_FAMILIES } from '../registration-policies/policy-contract';

export class LifecycleSchoolQueryDto {
  @ApiProperty() @IsUUID() organization_id!: string;
}
export class ResearchPolicyParamsDto {
  @ApiProperty({ enum: RESEARCH_FAMILIES })
  @IsIn(RESEARCH_FAMILIES)
  family!: (typeof RESEARCH_FAMILIES)[number];
}
export class ResearchPolicyVersionParamsDto extends ResearchPolicyParamsDto {
  @ApiProperty() @IsUUID() id!: string;
}
export class ResearchPolicyQueryDto extends LifecycleSchoolQueryDto {
  @ApiProperty() @IsUUID() programme_id!: string;
}
export class LifecycleEvidenceDto {
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(500) reference!: string;
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(500) provenance!: string;
}
export class ResearchPolicyWriteDto extends ResearchPolicyQueryDto {
  @ApiProperty() @IsUUID() intent_id!: string;
  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsUUID()
  expected_head_id?: string | null;
  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsUUID()
  draft_id?: string | null;
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(500) reason!: string;
  @ApiProperty({ type: [LifecycleEvidenceDto], maxItems: 100 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => LifecycleEvidenceDto)
  evidence!: LifecycleEvidenceDto[];
  @ApiProperty({ type: String, format: 'date-time' })
  @Type(() => Date)
  @IsDate()
  valid_from!: Date;
  @ApiPropertyOptional({ type: String, format: 'date-time', nullable: true })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  valid_to?: Date | null;
  @ApiPropertyOptional({ type: 'object', additionalProperties: true })
  @IsOptional()
  @IsObject()
  values?: object;
}
export class RegistrationPolicyParamsDto {
  @ApiProperty({ enum: REGISTRATION_FAMILIES })
  @IsIn(REGISTRATION_FAMILIES)
  family!: (typeof REGISTRATION_FAMILIES)[number];
}
export class RegistrationPolicyVersionParamsDto extends RegistrationPolicyParamsDto {
  @ApiProperty() @IsUUID() id!: string;
}
export class RegistrationPolicyQueryDto extends LifecycleSchoolQueryDto {
  @ApiProperty({ maxLength: 64 })
  @IsString()
  @MaxLength(64)
  programme_key!: string;
}
export class RegistrationPolicyDecisionDto extends RegistrationPolicyQueryDto {
  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsUUID()
  base_id?: string | null;
  @ApiProperty() @IsUUID() draft_id!: string;
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(128) intent_id!: string;
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(500) reason!: string;
  @ApiProperty({ type: [String], maxItems: 100 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @IsString({ each: true })
  @MinLength(1, { each: true })
  @MaxLength(128, { each: true })
  evidence!: string[];
}
export class RegistrationPolicyDraftDto extends RegistrationPolicyQueryDto {
  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsUUID()
  base_id?: string | null;
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(128) intent_id!: string;
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(500) reason!: string;
  @ApiProperty({ type: [String], maxItems: 100 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @IsString({ each: true })
  @MinLength(1, { each: true })
  @MaxLength(128, { each: true })
  evidence!: string[];
  @ApiProperty({ type: String, format: 'date-time' })
  @Type(() => Date)
  @IsDate()
  effective_from!: Date;
  @ApiProperty({ type: String, format: 'date-time' })
  @Type(() => Date)
  @IsDate()
  effective_to!: Date;
  @ApiProperty({ type: 'object', additionalProperties: true })
  @IsObject()
  values!: Prisma.InputJsonObject;
}
export class UniversityLifecycleView {
  @ApiProperty() @IsUUID() id!: string;
  @ApiProperty() @IsString() @MaxLength(64) family!: string;
  @ApiProperty() @IsInt() @Min(1) @Max(2147483647) version!: number;
  @ApiProperty() @IsString() @MaxLength(32) state!: string;
  @ApiProperty({ type: 'object', additionalProperties: true }) values!: object;
}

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
import { RESEARCH_CAPABILITY_IDS } from '../../common/capabilities/research-supervision.capabilities';
import {
  QUALIFICATION_FAMILIES,
  type QualificationFamily,
  type QualificationState,
} from '../qualifications/qualification-contract';
import { LifecycleSchoolQueryDto } from './university-lifecycle.dto';

const PURPOSES = ['supervision', 'examination', 'academic'] as const;
const STATES: readonly QualificationState[] = [
  'accepted',
  'rejected',
  'revoked',
  'declared',
  'clear',
  'conflict',
];

export class ResearchDecisionWriteDto extends LifecycleSchoolQueryDto {
  @ApiProperty() @IsUUID() subject_user_id!: string;
  @ApiProperty() @IsUUID() intent_id!: string;
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(500) reason!: string;
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(500) evidence!: string;
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(500) provenance!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  @Type(() => Date)
  @IsDate()
  valid_from!: Date;
  @ApiProperty({ type: String, format: 'date-time' })
  @Type(() => Date)
  @IsDate()
  valid_to!: Date;
  @ApiPropertyOptional() @IsOptional() @IsUUID() project_id?: string;
  @ApiPropertyOptional({ enum: RESEARCH_CAPABILITY_IDS })
  @IsOptional()
  @IsIn(RESEARCH_CAPABILITY_IDS)
  capability?: string;
  @ApiPropertyOptional() @IsOptional() @IsUUID() supersedes_id?: string;
  @ApiPropertyOptional({
    description:
      'Ending only: a panel or grant row recorded outside the ledger; send this or supersedes_id.',
  })
  @IsOptional()
  @IsUUID()
  resource_id?: string;
}
export class ResearchDecisionQueryDto extends LifecycleSchoolQueryDto {
  @ApiProperty() @IsUUID() resource_id!: string;
  @ApiProperty({ enum: ['appoint', 'issue'] })
  @IsIn(['appoint', 'issue'])
  action!: 'appoint' | 'issue';
}
export class LifecycleIdParamsDto {
  @ApiProperty() @IsUUID() id!: string;
}
export class ResearchDecisionView {
  @ApiProperty() @IsUUID() id!: string;
  @ApiProperty() @IsString() @MaxLength(16) action!: string;
  @ApiProperty() @IsUUID() organization_id!: string;
  @ApiProperty() @IsUUID() subject_user_id!: string;
  @ApiProperty({ nullable: true, type: String }) project_id!: string | null;
  @ApiProperty({ nullable: true, type: String }) capability!: string | null;
  @ApiProperty() @IsUUID() resource_id!: string;
  @ApiProperty({ nullable: true, type: String }) supersedes_id!: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) valid_from!: Date;
  @ApiProperty({ type: String, format: 'date-time' }) valid_to!: Date;
}

export class QualificationParamsDto {
  @ApiProperty({ enum: QUALIFICATION_FAMILIES })
  @IsIn(QUALIFICATION_FAMILIES)
  family!: QualificationFamily;
}
export class QualificationVersionParamsDto extends QualificationParamsDto {
  @ApiProperty() @IsUUID() id!: string;
}
export class QualificationProgrammeQueryDto extends LifecycleSchoolQueryDto {
  @ApiProperty() @IsUUID() programme_id!: string;
}
export class QualificationFactQueryDto extends QualificationProgrammeQueryDto {
  @ApiProperty() @IsUUID() subject_id!: string;
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(128) criterion!: string;
  @ApiProperty({ enum: PURPOSES })
  @IsIn(PURPOSES)
  purpose!: (typeof PURPOSES)[number];
  @ApiPropertyOptional() @IsOptional() @IsUUID() related_person_id?: string;
}
export class QualificationEvidenceDto {
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(500) reference!: string;
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(128) version!: string;
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  recorded_from!: string;
}
class QualificationRecordDto extends QualificationProgrammeQueryDto {
  // The version columns are PostgreSQL int4.
  @ApiProperty() @IsInt() @Min(1) @Max(2147483647) version!: number;
  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @IsUUID()
  supersedes_id?: string | null;
  @ApiProperty({ type: String, format: 'date-time' })
  @Type(() => Date)
  @IsDate()
  effective_from!: Date;
  @ApiProperty({ type: String, format: 'date-time' })
  @Type(() => Date)
  @IsDate()
  effective_to!: Date;
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(500) reason!: string;
  @ApiProperty({ type: [QualificationEvidenceDto], maxItems: 100 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => QualificationEvidenceDto)
  evidence!: QualificationEvidenceDto[];
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(128) intent_id!: string;
}
export class QualificationPolicyWriteDto extends QualificationRecordDto {
  @ApiProperty({ type: [String], maxItems: 100 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @IsString({ each: true })
  @MinLength(1, { each: true })
  @MaxLength(128, { each: true })
  codes!: string[];
}
/** Publication by a second approver: the draft's content, restated. */
export class QualificationPolicyPublishDto extends QualificationPolicyWriteDto {
  @ApiProperty() @IsUUID() draft_id!: string;
}
export class QualificationFactWriteDto extends QualificationRecordDto {
  @ApiProperty() @IsUUID() subject_id!: string;
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(128) criterion!: string;
  @ApiProperty({ enum: PURPOSES })
  @IsIn(PURPOSES)
  purpose!: (typeof PURPOSES)[number];
  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @IsUUID()
  related_person_id?: string | null;
  @ApiProperty() @IsUUID() policy_id!: string;
  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @IsUUID()
  declaration_id?: string | null;
  @ApiProperty({ enum: STATES }) @IsIn(STATES) state!: QualificationState;
  @ApiProperty({ type: 'object', additionalProperties: true })
  @IsObject()
  details!: Prisma.InputJsonObject;
}
export class QualificationPolicyView {
  @ApiProperty() @IsUUID() id!: string;
  @ApiProperty() @IsString() @IsIn(QUALIFICATION_FAMILIES) family!: string;
  @ApiProperty() @IsUUID() programme_id!: string;
  @ApiProperty() @IsInt() @Min(1) @Max(2147483647) version!: number;
  @ApiProperty({ type: [String] }) codes!: string[];
  @ApiProperty({ type: String, format: 'date-time' }) effective_from!: Date;
  @ApiProperty({ type: String, format: 'date-time' }) effective_to!: Date;
}
export class QualificationFactView {
  @ApiProperty() @IsUUID() id!: string;
  @ApiProperty() @IsString() @IsIn(QUALIFICATION_FAMILIES) family!: string;
  @ApiProperty() @IsUUID() programme_id!: string;
  @ApiProperty() @IsUUID() subject_id!: string;
  @ApiProperty() @IsString() @MaxLength(128) criterion!: string;
  @ApiProperty() @IsString() @IsIn(PURPOSES) purpose!: string;
  @ApiProperty() @IsString() @IsIn(STATES) state!: string;
  @ApiProperty() @IsInt() @Min(1) @Max(2147483647) version!: number;
  @ApiProperty() @IsUUID() policy_id!: string;
  @ApiProperty({ nullable: true, type: String }) supersedes_id!: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) effective_from!: Date;
  @ApiProperty({ type: String, format: 'date-time' }) effective_to!: Date;
}
export class QualificationCurrentFactView {
  @ApiProperty() @IsString() @MaxLength(32) state!: string;
  @ApiProperty({ nullable: true, type: String }) code!: string | null;
  @ApiProperty({ type: () => QualificationFactView, nullable: true })
  fact!: QualificationFactView | null;
}

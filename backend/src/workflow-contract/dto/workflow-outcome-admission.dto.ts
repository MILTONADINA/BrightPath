import {
  ApiProperty,
  ApiPropertyOptional,
  type ApiPropertyOptions,
} from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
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
import { WORKFLOW_ELEMENT_KINDS } from '../workflow-outcome-admission.helper';

/** Names are labels only: a lower-case dotted/underscored token, never free text. */
export const WORKFLOW_ELEMENT_NAME_PATTERN = /^[a-z0-9][a-z0-9._-]{0,119}$/;
export const WORKFLOW_REQUIREMENT_ID_PATTERN = /^[A-Z0-9][A-Z0-9-]{0,119}$/;
export const WORKFLOW_ADMISSION_VERDICTS = [
  'admitted_spec_only',
  'refused',
] as const;

const NAME_LIST: ApiPropertyOptions = {
  type: [String],
  maxItems: 50,
  pattern: WORKFLOW_ELEMENT_NAME_PATTERN.source,
};

/** A happy-path diagram, candidate row or example submitted for admission. */
export class WorkflowOutcomeDeclarationDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent; a replay returns the same evaluation',
  })
  @IsUUID()
  intent_id!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'School the evaluation is filed under; defaults to the caller single authorized school',
  })
  @IsOptional()
  @IsUUID()
  organization_id?: string;

  @ApiProperty({ minLength: 1, maxLength: 120 })
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  @Matches(WORKFLOW_ELEMENT_NAME_PATTERN)
  declaration_id!: string;

  @ApiPropertyOptional({
    nullable: true,
    type: String,
    description:
      'The approved atomic row the declaration claims to be bound to',
  })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  @Matches(WORKFLOW_REQUIREMENT_ID_PATTERN)
  owning_requirement_id?: string | null;

  @ApiProperty(NAME_LIST)
  @IsArray()
  @ArrayMaxSize(50)
  @Matches(WORKFLOW_ELEMENT_NAME_PATTERN, { each: true })
  actors!: string[];

  @ApiProperty(NAME_LIST)
  @IsArray()
  @ArrayMaxSize(50)
  @Matches(WORKFLOW_ELEMENT_NAME_PATTERN, { each: true })
  thresholds!: string[];

  @ApiProperty(NAME_LIST)
  @IsArray()
  @ArrayMaxSize(50)
  @Matches(WORKFLOW_ELEMENT_NAME_PATTERN, { each: true })
  providers!: string[];

  @ApiProperty(NAME_LIST)
  @IsArray()
  @ArrayMaxSize(50)
  @Matches(WORKFLOW_ELEMENT_NAME_PATTERN, { each: true })
  sanctions!: string[];

  @ApiProperty(NAME_LIST)
  @IsArray()
  @ArrayMaxSize(50)
  @Matches(WORKFLOW_ELEMENT_NAME_PATTERN, { each: true })
  schedules!: string[];
}

/** Evaluate the declaration a published contract entry itself makes. */
export class WorkflowEntryAdmissionDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent; a replay returns the same evaluation',
  })
  @IsUUID()
  intent_id!: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  organization_id?: string;

  @ApiProperty({
    description:
      'Subject only: names the published contract entry to evaluate; it selects nothing to execute and grants no authority',
    maxLength: 120,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  subject_transition_id!: string;
}

export class WorkflowAdmissionsQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  organization_id?: string;

  @ApiPropertyOptional({ enum: WORKFLOW_ADMISSION_VERDICTS })
  @IsOptional()
  @IsIn(WORKFLOW_ADMISSION_VERDICTS)
  verdict?: (typeof WORKFLOW_ADMISSION_VERDICTS)[number];

  @ApiPropertyOptional({
    description: 'Opaque cursor from the previous page meta.nextCursor',
    maxLength: 200,
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  cursor?: string;
}

export class WorkflowUnapprovedElementDto {
  @ApiProperty({ enum: WORKFLOW_ELEMENT_KINDS })
  @IsIn(WORKFLOW_ELEMENT_KINDS)
  kind!: (typeof WORKFLOW_ELEMENT_KINDS)[number];

  @ApiProperty() name!: string;
}

export class WorkflowAdmissionViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty({ enum: ['declaration', 'contract_entry'] })
  subject_kind!: string;
  @ApiProperty() declaration_id!: string;
  @ApiProperty({ nullable: true, type: String })
  owning_requirement_id!: string | null;
  @ApiProperty({ enum: WORKFLOW_ADMISSION_VERDICTS })
  verdict!: string;
  @ApiProperty() missing_owning_row!: boolean;
  @ApiProperty({ type: [WorkflowUnapprovedElementDto] })
  unapproved_elements!: WorkflowUnapprovedElementDto[];
  @ApiProperty({
    description: 'Always false: no outcome is reachable from a declaration',
  })
  reachable!: boolean;
  @ApiProperty({
    enum: [
      'declaration_refused',
      'release_authority_unavailable',
      'no_profile_enables_outcome',
    ],
  })
  reachability_reason!: string;
  @ApiProperty({ type: [String] }) enabled_in_profiles!: string[];
  @ApiProperty({ enum: ['absent'] }) signed_decision!: string;
  @ApiProperty() contract_version!: string;
  @ApiProperty() contract_digest!: string;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
}

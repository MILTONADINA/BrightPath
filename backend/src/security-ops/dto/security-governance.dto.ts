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
} from 'class-validator';
import { SecuritySchoolSelectionDto } from './security-school-selection.dto';

const IDENTITY_FIELDS = ['id_document_number', 'phone', 'email'] as const;
const RECORD_KINDS = [
  'incident_evidence',
  'visitor_entry',
  'round_observation',
] as const;
const NOT_BLANK = /\S/;
/** The int4 ceiling of the columns: a storage bound, not a policy. */
const INT4_MAX = 2147483647;

/** A publication: the client intent and the approver's recorded reason. */
export class GovernedPublicationDto extends SecuritySchoolSelectionDto {
  @ApiProperty({ format: 'uuid', description: 'Client id of this write' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @Matches(NOT_BLANK)
  @MaxLength(500)
  reason!: string;
}

export class EntryProcedureDraftDto extends GovernedPublicationDto {
  @ApiProperty({ enum: IDENTITY_FIELDS, isArray: true })
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(IDENTITY_FIELDS.length)
  @IsIn(IDENTITY_FIELDS, { each: true })
  required_fields!: Array<(typeof IDENTITY_FIELDS)[number]>;

  @ApiProperty({ maxLength: 60 })
  @IsString()
  @Matches(NOT_BLANK)
  @MaxLength(60)
  retention_class!: string;

  @ApiProperty({ minimum: 0, maximum: 1439 })
  @IsInt()
  @Min(0)
  @Max(1439)
  day_boundary_minutes!: number;
}

export class RetentionPolicyDraftDto extends GovernedPublicationDto {
  @ApiProperty({ enum: RECORD_KINDS })
  @IsIn(RECORD_KINDS)
  record_kind!: (typeof RECORD_KINDS)[number];

  @ApiProperty({ maxLength: 60 })
  @IsString()
  @Matches(NOT_BLANK)
  @MaxLength(60)
  retention_class!: string;

  @ApiProperty({ minimum: 1, description: 'Entered by the school (LB-08)' })
  @IsInt()
  @Min(1)
  @Max(INT4_MAX)
  period_days!: number;
}

export class GovernedPageQueryDto extends SecuritySchoolSelectionDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}

export class RetentionVersionQueryDto extends GovernedPageQueryDto {
  @ApiProperty({ enum: RECORD_KINDS })
  @IsIn(RECORD_KINDS)
  record_kind!: (typeof RECORD_KINDS)[number];
}

export class RetentionInForceQueryDto extends SecuritySchoolSelectionDto {
  @ApiProperty({ enum: RECORD_KINDS })
  @IsIn(RECORD_KINDS)
  record_kind!: (typeof RECORD_KINDS)[number];

  @ApiPropertyOptional({ maxLength: 60 })
  @IsOptional()
  @IsString()
  @Matches(NOT_BLANK)
  @MaxLength(60)
  retention_class?: string;
}

class GovernedPageDto {
  @ApiProperty() has_more!: boolean;
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
}

export class EntryProcedureDraftView {
  @ApiProperty() id!: string;
  @ApiProperty({ type: [String] }) required_fields!: string[];
  @ApiProperty() retention_class!: string;
  @ApiProperty() day_boundary_minutes!: number;
  @ApiProperty() base_version!: number;
  @ApiProperty() reason!: string;
  @ApiProperty() drafted_by!: string;
  @ApiProperty() created_at!: Date;
  @ApiPropertyOptional() published?: boolean;
}

export class EntryProcedureDraftPage extends GovernedPageDto {
  @ApiProperty({ type: [EntryProcedureDraftView] })
  data!: EntryProcedureDraftView[];
}

export class GovernedPublicationView {
  @ApiProperty() id!: string;
  @ApiProperty() draft_id!: string;
  @ApiProperty() version!: number;
  @ApiProperty() drafted_by!: string;
  @ApiProperty() published_by!: string;
  @ApiProperty() reason!: string;
  @ApiProperty() published_at!: Date;
}

export class RetentionPublicationView extends GovernedPublicationView {
  @ApiProperty() record_kind!: string;
  @ApiProperty() retention_class!: string;
}

export class EntryProcedureVersionView {
  @ApiProperty() id!: string;
  @ApiProperty() version!: number;
  @ApiProperty({ type: [String] }) required_fields!: string[];
  @ApiProperty() retention_class!: string;
  @ApiProperty() day_boundary_minutes!: number;
  @ApiProperty() created_at!: Date;
}

export class EntryProcedureVersionPage extends GovernedPageDto {
  @ApiProperty({ type: [EntryProcedureVersionView] })
  data!: EntryProcedureVersionView[];
}

export class EntryProcedureInForceView {
  @ApiProperty() available!: boolean;
  @ApiProperty({ type: Object, nullable: true }) procedure!: object | null;
}

export class RetentionPolicyDraftView {
  @ApiProperty() id!: string;
  @ApiProperty() record_kind!: string;
  @ApiProperty() retention_class!: string;
  @ApiProperty() period_days!: number;
  @ApiProperty() base_version!: number;
  @ApiProperty() reason!: string;
  @ApiProperty() drafted_by!: string;
  @ApiProperty() created_at!: Date;
  @ApiPropertyOptional() published?: boolean;
}

export class RetentionPolicyDraftPage extends GovernedPageDto {
  @ApiProperty({ type: [RetentionPolicyDraftView] })
  data!: RetentionPolicyDraftView[];
}

export class RetentionPolicyVersionView {
  @ApiProperty() id!: string;
  @ApiProperty() record_kind!: string;
  @ApiProperty() retention_class!: string;
  @ApiProperty() period_days!: number;
  @ApiProperty() version!: number;
  @ApiProperty() created_at!: Date;
}

export class RetentionPolicyVersionPage extends GovernedPageDto {
  @ApiProperty({ type: [RetentionPolicyVersionView] })
  data!: RetentionPolicyVersionView[];
}

export class RetentionPolicyInForceView {
  @ApiProperty() available!: boolean;
  @ApiProperty({ type: RetentionPolicyVersionView, nullable: true })
  policy!: RetentionPolicyVersionView | null;
}

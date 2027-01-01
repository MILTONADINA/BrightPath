import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsDefined,
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

/** Opaque reviewed-document references only, never free text or URLs. */
const REFERENCE = /^[a-zA-Z][a-zA-Z0-9_.:-]{0,159}$/;

export class WorkOrderTypePublishDto {
  @ApiProperty({ format: 'uuid', description: 'Client id; the intent_id' })
  @IsUUID()
  id!: string;

  @ApiProperty({ minimum: 0, description: 'Latest version the caller saw' })
  @IsInt()
  @Min(0)
  @Max(2147483646)
  expected_version!: number;

  @ApiProperty({ pattern: '^[a-z][a-z0-9_]{0,39}$' })
  @Matches(/^[a-z][a-z0-9_]{0,39}$/)
  type_code!: string;

  @ApiProperty({ type: [String], minItems: 1, maxItems: 30 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(30)
  @ArrayUnique()
  @IsString({ each: true })
  @MaxLength(40, { each: true })
  required_evidence_kinds!: string[];
}

export class WorkOrderTypeDraftDto {
  @ApiProperty({ format: 'uuid', description: 'Client id of this write' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ minimum: 0, description: 'Latest version the caller saw' })
  @IsInt()
  @Min(0)
  @Max(2147483646)
  expected_version!: number;

  @ApiProperty({ pattern: '^[a-z][a-z0-9_]{0,39}$' })
  @Matches(/^[a-z][a-z0-9_]{0,39}$/)
  type_code!: string;

  @ApiProperty({ type: [String], minItems: 1, maxItems: 30 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(30)
  @ArrayUnique()
  @IsString({ each: true })
  @MaxLength(40, { each: true })
  required_evidence_kinds!: string[];
}

export class WorkOrderTypeDraftPublishDto {
  @ApiProperty({ format: 'uuid', description: 'Client id of the publication' })
  @IsUUID()
  intent_id!: string;
}

export class WorkOrderTypeDraftView {
  @ApiProperty() id!: string;
  @ApiProperty() type_code!: string;
  @ApiProperty({ type: [String] }) required_evidence_kinds!: string[];
  @ApiProperty() base_version!: number;
  @ApiProperty() revision!: number;
  @ApiProperty() drafted_by!: string;
  @ApiProperty() created_at!: Date;
}

export class WorkOrderTypeDraftPage {
  @ApiProperty({ type: [WorkOrderTypeDraftView] })
  data!: WorkOrderTypeDraftView[];
  @ApiProperty() has_more!: boolean;
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
}

export class SafetyDecisionCreateDto {
  @ApiProperty({ format: 'uuid', description: 'Client id; the intent_id' })
  @IsUUID()
  id!: string;

  @ApiProperty({ enum: ['site_safe', 'not_safe'] })
  @IsIn(['site_safe', 'not_safe'])
  decision!: 'site_safe' | 'not_safe';

  @ApiPropertyOptional({ format: 'uuid', description: 'Decision corrected' })
  @IsOptional()
  @IsUUID()
  supersedes_id?: string;
}

export class RoundAssignmentCreateDto {
  @ApiProperty({ format: 'uuid', description: 'Client id; the intent_id' })
  @IsUUID()
  id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  round_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  officer_id!: string;

  @ApiProperty({ format: 'date-time' })
  @IsISO8601({ strict: true })
  window_start!: string;

  @ApiProperty({ format: 'date-time' })
  @IsISO8601({ strict: true })
  window_end!: string;

  @ApiProperty({ type: [String], minItems: 1, maxItems: 30 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(30)
  @ArrayUnique()
  @IsString({ each: true })
  @MaxLength(120, { each: true })
  required_checkpoints!: string[];

  @ApiProperty()
  @IsBoolean()
  require_location_fix!: boolean;

  @ApiProperty()
  @IsBoolean()
  require_capture_in_window!: boolean;

  @ApiProperty()
  @IsBoolean()
  allow_late!: boolean;

  @ApiProperty()
  @Matches(REFERENCE)
  reason_reference!: string;

  @ApiProperty()
  @Matches(REFERENCE)
  evidence_reference!: string;
}

export class RoundAssignmentRevokeDto {
  @ApiProperty({ format: 'uuid', description: 'Client id; the intent_id' })
  @IsUUID()
  id!: string;

  @ApiProperty()
  @Matches(REFERENCE)
  reason_reference!: string;

  @ApiProperty()
  @Matches(REFERENCE)
  evidence_reference!: string;
}

export class RoundAssignmentReassignDto {
  @ApiProperty({ type: RoundAssignmentRevokeDto })
  @IsDefined()
  @ValidateNested()
  @Type(() => RoundAssignmentRevokeDto)
  revocation!: RoundAssignmentRevokeDto;

  @ApiProperty({ type: RoundAssignmentCreateDto })
  @IsDefined()
  @ValidateNested()
  @Type(() => RoundAssignmentCreateDto)
  replacement!: RoundAssignmentCreateDto;
}

export class WorkOrderTypeView {
  @ApiProperty() id!: string;
  @ApiProperty() type_code!: string;
  @ApiProperty() version!: number;
  @ApiProperty({ type: [String] }) required_evidence_kinds!: string[];
  @ApiProperty() created_at!: Date;
}

export class WorkOrderTypePublished {
  @ApiProperty({ type: WorkOrderTypeView }) publication!: WorkOrderTypeView;
  @ApiProperty() replayed!: boolean;
}

export class WorkOrderTypePage {
  @ApiProperty({ type: [WorkOrderTypeView] }) data!: WorkOrderTypeView[];
  @ApiProperty() has_more!: boolean;
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
}

export class SafetyDecisionView {
  @ApiProperty() id!: string;
  @ApiProperty() work_order_id!: string;
  @ApiProperty({ enum: ['site_safe', 'not_safe'] }) decision!: string;
  @ApiProperty() authority_reference!: string;
  @ApiProperty() recorded_at!: Date;
}

export class SafetyDecisionRecorded {
  @ApiProperty({ type: SafetyDecisionView }) decision!: SafetyDecisionView;
  @ApiProperty() replayed!: boolean;
}

export class SafetyDecisionPage {
  @ApiProperty({ type: [SafetyDecisionView] }) data!: SafetyDecisionView[];
  @ApiProperty() has_more!: boolean;
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
}

export class RoundAssignmentChange {
  @ApiProperty() id!: string;
  @ApiProperty() assignment_id!: string;
  @ApiProperty() replayed!: boolean;
  @ApiProperty() effective_at!: Date;
}

export class RoundAssignmentIssued {
  @ApiProperty() id!: string;
  @ApiProperty() replayed!: boolean;
}

export class RoundAssignmentReassigned {
  @ApiProperty({ type: RoundAssignmentChange })
  revocation!: RoundAssignmentChange;
  @ApiProperty({ type: RoundAssignmentIssued })
  assignment!: RoundAssignmentIssued;
}

export class RoundAssignmentView {
  @ApiProperty() id!: string;
  @ApiProperty() round_id!: string;
  @ApiProperty() officer_id!: string;
  @ApiProperty() window_start!: Date;
  @ApiProperty() window_end!: Date;
  @ApiProperty({ type: [String] }) required_checkpoints!: string[];
  @ApiProperty() created_at!: Date;
  @ApiProperty() revoked!: boolean;
}

export class RoundAssignmentPage {
  @ApiProperty({ type: [RoundAssignmentView] }) data!: RoundAssignmentView[];
  @ApiProperty() has_more!: boolean;
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
}

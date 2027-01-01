import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsIn,
  IsInt,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { CONDUCT_PARTITIONS } from './conduct-disclosure.policy';
import type { ConductPartition } from './conduct-disclosure.policy';
import { ConductSafetyAssignmentListQueryDto } from './conduct-safety-assignment-read.dto';

export const CONDUCT_DRAFT_KINDS = ['PURPOSE', 'MEASURE'] as const;
export type ConductDraftKind = (typeof CONDUCT_DRAFT_KINDS)[number];

export class ConductDraftListQueryDto extends ConductSafetyAssignmentListQueryDto {
  @ApiProperty({ enum: CONDUCT_DRAFT_KINDS })
  @IsIn(CONDUCT_DRAFT_KINDS)
  kind!: ConductDraftKind;
}

export class DraftConductAssignmentDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ enum: CONDUCT_DRAFT_KINDS })
  @IsIn(CONDUCT_DRAFT_KINDS)
  kind!: ConductDraftKind;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  principal_id!: string;

  @ApiPropertyOptional({ enum: CONDUCT_PARTITIONS })
  @ValidateIf(
    (d: DraftConductAssignmentDto, value) =>
      d.kind === 'PURPOSE' || value !== undefined,
  )
  @IsIn(CONDUCT_PARTITIONS)
  partition?: ConductPartition;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'A purpose grant for this one record only',
  })
  @ValidateIf((_d, value) => value !== undefined)
  @IsUUID()
  incident_id?: string;

  @ApiPropertyOptional({ format: 'date-time' })
  @ValidateIf(
    (d: DraftConductAssignmentDto, value) =>
      d.kind === 'PURPOSE' || value !== undefined,
  )
  @IsDateString({ strict: true })
  expires_at?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @ValidateIf(
    (d: DraftConductAssignmentDto, value) =>
      d.kind === 'MEASURE' || value !== undefined,
  )
  @IsUUID()
  measure_id?: string;

  @ApiProperty({ pattern: '^[a-z0-9_]+$', maxLength: 100 })
  @Matches(/^[a-z0-9_]+$/)
  @MaxLength(100)
  reason_code!: string;
}

export class DecideConductAssignmentDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    minimum: 1,
    maximum: 2147483647,
    description: 'The version the person read',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  expected_version!: number;
}

export class ConductAssignmentReceiptDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ minimum: 1 }) version!: number;
}

export class ConductAssignmentRowDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ minimum: 1 }) version!: number;
  @ApiProperty({ type: String, nullable: true }) person_name!: string | null;
  @ApiProperty({ type: String, nullable: true }) partition!: string | null;
  @ApiProperty({ type: String, nullable: true }) learner_name!: string | null;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'The one record of a record grant; null is the whole school',
  })
  record_label!: string | null;
  @ApiProperty({ type: String, nullable: true, format: 'date-time' })
  expires_at!: Date | null;
  @ApiProperty({
    description: 'False when the reader drafted it or is its subject',
  })
  may_decide!: boolean;
}

export class ConductAssignmentPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [ConductAssignmentRowDto] })
  data!: ConductAssignmentRowDto[];
  @ApiProperty({ nullable: true, type: String, format: 'uuid' })
  nextCursor!: string | null;
}

export class ConductSafetyMeasureRowDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, nullable: true }) learner_name!: string | null;
  @ApiProperty() action!: string;
  @ApiProperty({ type: String, format: 'date-time' }) review_by!: string;
}

export class ConductSafetyMeasurePageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [ConductSafetyMeasureRowDto] })
  data!: ConductSafetyMeasureRowDto[];
  @ApiProperty({ nullable: true, type: String, format: 'uuid' })
  nextCursor!: string | null;
}

export class ConductGrantRecordRowDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ description: 'Learner and day' }) label!: string;
}

export class ConductGrantRecordPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [ConductGrantRecordRowDto] })
  data!: ConductGrantRecordRowDto[];
  @ApiProperty({ nullable: true, type: String, format: 'uuid' })
  nextCursor!: string | null;
}

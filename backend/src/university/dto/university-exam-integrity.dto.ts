import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  HANDOVER_KINDS,
  INCIDENT_KINDS,
  type HandoverKind,
  type IncidentKind,
} from '../university-exam-integrity.helper';

/** POST /university/exams/integrity/incidents (FR-018). */
export class RecordIntegrityIncidentDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  timetable_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  registration_id!: string;

  @ApiProperty({
    enum: INCIDENT_KINDS,
    description: 'Substitution kinds are recorded as denied, never applied',
  })
  @IsIn(INCIDENT_KINDS)
  incident_kind!: IncidentKind;

  @ApiProperty({ description: 'Reason for the record', maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;

  @ApiPropertyOptional({
    description: 'Reference to restricted evidence held by custody; no content',
    maxLength: 200,
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  evidence_ref?: string;

  @ApiProperty({ description: 'Client idempotency key', format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}

/** POST /university/exams/timetable/:id/custody-gaps (FR-018). */
export class RecordCustodyGapDto {
  @ApiProperty({ enum: HANDOVER_KINDS })
  @IsIn(HANDOVER_KINDS)
  handover_kind!: HandoverKind;

  @ApiProperty({ maxLength: 120 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  gap_from_actor!: string;

  @ApiProperty({ maxLength: 120 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  gap_to_actor!: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  gap_reason!: string;

  @ApiProperty({ description: 'Client idempotency key', format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}

/** GET /university/exams/timetable/:id/integrity-incidents query (FR-018). */
export class ListIntegrityIncidentsQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

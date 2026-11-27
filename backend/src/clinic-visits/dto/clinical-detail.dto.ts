import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, Matches } from 'class-validator';
import {
  ClinicalEncounterDto,
  ClinicalMedicationOrderContentDto,
  ClinicalProjection,
} from './clinical.dto';

/**
 * Feature 07 (BPA-CLINICAL) wire contracts for the detail reads
 * `GET /clinical/encounters/{id}` and `GET /clinical/medication-orders/{id}`.
 *
 * The request carries only the resource id (path) and the read purpose
 * (query). `tenant_id`, the learner, the learner's school leaf and the actor
 * are derived server-side (FR-010); the global ValidationPipe runs with
 * forbidNonWhitelisted, so an injected scope field is rejected.
 */

/** Detail read query: the purpose code only (same rule as the list DTOs). */
export class ClinicalDetailReadQueryDto {
  @ApiPropertyOptional({
    maxLength: 64,
    example: 'CLINICAL_CARE',
    description:
      'Purpose code configured by the school clinical authority policy. Absent or not granted: 403.',
  })
  @IsOptional()
  @IsString()
  @Matches(/^[A-Z][A-Z0-9_]{1,63}$/, {
    message: 'purpose must be an upper-case purpose code',
  })
  purpose?: string;
}

export class ClinicalDetailEncounterQueryDto extends ClinicalDetailReadQueryDto {}

export class ClinicalDetailMedicationOrderQueryDto extends ClinicalDetailReadQueryDto {}

/**
 * One immutable, attributable encounter version. Only identity, author,
 * reason and time: the version snapshot content is never returned here.
 */
export class ClinicalDetailEncounterVersionDto {
  @ApiProperty({ minimum: 1 })
  version_no!: number;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'The version this one corrected; null for version 1',
  })
  base_version_no!: number | null;

  @ApiProperty({ format: 'uuid', description: 'The attributable author' })
  recorded_by!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  recorded_at!: string;

  @ApiProperty({
    description:
      'Clinician-entered correction reason, or ENCOUNTER_CREATED for version 1',
  })
  reason!: string;
}

/** EncounterDto v1 plus the learner and the attributable version history. */
export class ClinicalDetailEncounterDto extends ClinicalEncounterDto {
  @ApiProperty({
    format: 'uuid',
    description: 'The exact learner (student) id',
  })
  student_id!: string;

  @ApiProperty({
    type: [ClinicalDetailEncounterVersionDto],
    nullable: true,
    description:
      'Attributable version history in immutable order (version_no ascending, at most 100). Present only for the clinical projection.',
  })
  versions!: ClinicalDetailEncounterVersionDto[] | null;

  @ApiProperty({
    description:
      'True when the history holds more than the returned 100 versions',
  })
  versions_truncated!: boolean;
}

/**
 * One medication order version. There is no dose field: the dose is the
 * prescriber's approved dosing statement referenced by `dose_instruction_ref`
 * and the software never supplies or defaults one (FR-003).
 */
export class ClinicalDetailMedicationOrderDto {
  @ApiProperty({ enum: [1] })
  schema_version!: 1;

  @ApiProperty({ format: 'uuid', description: 'This order version row' })
  id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Identity shared by every version',
  })
  order_group_id!: string;

  @ApiProperty({ format: 'uuid', description: 'The exact learner' })
  learner_id!: string;

  @ApiProperty({ minimum: 1, description: 'Version number of this row' })
  version_no!: number;

  @ApiProperty({ format: 'uuid', description: 'The authorized prescriber' })
  prescriber_id!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;

  @ApiProperty({
    format: 'uuid',
    description:
      'The current (newest) version row of this order group. An administration binds to this id and current_version_no; any other version is refused as stale (US-07.4).',
  })
  current_order_id!: string;

  @ApiProperty({ minimum: 1, description: 'The current order_version' })
  current_version_no!: number;

  @ApiProperty({ description: 'True when this row is the current version' })
  is_current!: boolean;

  @ApiProperty({ enum: ClinicalProjection })
  projection!: ClinicalProjection;

  @ApiProperty({
    type: ClinicalMedicationOrderContentDto,
    nullable: true,
    description:
      'Medication, dose-instruction and safety-review references; present only for the clinical projection',
  })
  clinical!: ClinicalMedicationOrderContentDto | null;
}

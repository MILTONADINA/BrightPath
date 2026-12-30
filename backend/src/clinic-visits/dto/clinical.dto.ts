import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { VisitStatus } from './create-clinic-visit.dto';

/**
 * Feature 07 (BPA-CLINICAL) wire contracts for `POST /clinical/encounters`,
 * `GET /clinical/encounters` and `GET /clinical/medication-orders`.
 *
 * `tenant_id`, the learner's school leaf `organization_id`, the actor and the
 * consent/assent facts are never accepted from the request: they are derived
 * server-side (FR-010, Data Ownership "Consent/assent"). The global
 * ValidationPipe runs with forbidNonWhitelisted, so an injected scope field is
 * rejected outright.
 */

/** Which projection a read returned (FR-001 / FR-002). */
export enum ClinicalProjection {
  CLINICAL = 'clinical',
  GENERAL = 'general',
}

const UNKNOWN_NOT_NONE =
  'null means "not recorded" and must be shown as unknown, never as none (FR-012).';

export class ClinicalCreateEncounterDto {
  @ApiProperty({
    format: 'uuid',
    description:
      'Client intent id (FR-011). A replay with the same intent, learner and content returns the same encounter; the same intent with any other learner or content is a 409 conflict.',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'The exact learner (student) id',
  })
  @IsUUID()
  learner_id!: string;

  @ApiProperty({
    description: 'Presenting complaint, entered by the clinician',
    maxLength: 2000,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  complaint!: string;

  @ApiPropertyOptional({
    enum: VisitStatus,
    default: VisitStatus.OBSERVATION,
    description: 'Visit disposition',
  })
  @IsOptional()
  @IsEnum(VisitStatus)
  status?: VisitStatus;

  @ApiProperty({
    example: '2026-11-12',
    description:
      'Tenant-local calendar day of the visit (YYYY-MM-DD), captured by the client.',
  })
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'visit_date must be YYYY-MM-DD' })
  visit_date!: string;

  @ApiPropertyOptional({ example: '14:30', description: 'HH:mm or HH:mm:ss' })
  @IsOptional()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/, {
    message: 'visit_time must be HH:mm or HH:mm:ss',
  })
  visit_time?: string;

  @ApiPropertyOptional({
    maxLength: 2000,
    description:
      'Clinician-entered diagnosis. The platform never supplies one.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  diagnosis?: string;

  @ApiPropertyOptional({
    maxLength: 2000,
    description:
      'Clinician-entered treatment. The platform never supplies one.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  treatment?: string;

  @ApiPropertyOptional({
    maxLength: 2000,
    description:
      'Clinician-entered prescription text. The platform never supplies a dosage; a medication order is a separate record (FR-003).',
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  prescription?: string;

  @ApiPropertyOptional({ minimum: 25, maximum: 45, description: 'Celsius' })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 1 })
  @Min(25)
  @Max(45)
  temperature?: number;

  @ApiPropertyOptional({ maxLength: 20, example: '120/80' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  blood_pressure?: string;

  @ApiPropertyOptional({ minimum: 0, maximum: 500, description: 'Kilograms' })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(500)
  weight?: number;

  @ApiPropertyOptional({ maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  referred_to?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  return_to_class?: boolean;

  @ApiPropertyOptional({ maxLength: 2000, description: 'Clinical free text' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}

/** Clinical content of an encounter: only with the clinical read capability. */
export class ClinicalEncounterContentDto {
  @ApiProperty({ type: String, nullable: true, description: UNKNOWN_NOT_NONE })
  complaint!: string | null;

  @ApiProperty({ type: String, nullable: true, description: UNKNOWN_NOT_NONE })
  diagnosis!: string | null;

  @ApiProperty({ type: String, nullable: true, description: UNKNOWN_NOT_NONE })
  treatment!: string | null;

  @ApiProperty({ type: String, nullable: true, description: UNKNOWN_NOT_NONE })
  prescription!: string | null;

  @ApiProperty({ type: Number, nullable: true, description: UNKNOWN_NOT_NONE })
  temperature!: number | null;

  @ApiProperty({ type: String, nullable: true, description: UNKNOWN_NOT_NONE })
  blood_pressure!: string | null;

  @ApiProperty({ type: Number, nullable: true, description: UNKNOWN_NOT_NONE })
  weight!: number | null;

  @ApiProperty({ type: String, nullable: true, description: UNKNOWN_NOT_NONE })
  referred_to!: string | null;

  @ApiProperty({ type: String, nullable: true, description: UNKNOWN_NOT_NONE })
  notes!: string | null;
}

/** EncounterDto v1 (API Requirements table). */
export class ClinicalEncounterDto {
  @ApiProperty({ enum: [1], description: 'Contract version of this DTO' })
  schema_version!: 1;

  @ApiProperty({ format: 'uuid', description: 'Stable encounter identity' })
  id!: string;

  @ApiProperty({ minimum: 1, description: 'Current encounter version' })
  version_no!: number;

  @ApiProperty({ enum: VisitStatus })
  status!: string;

  @ApiProperty({ type: String, nullable: true, example: '2026-11-12' })
  visit_date!: string | null;

  @ApiProperty({ type: String, nullable: true, example: '14:30:00' })
  visit_time!: string | null;

  @ApiProperty({ type: Boolean, nullable: true, description: UNKNOWN_NOT_NONE })
  return_to_class!: boolean | null;

  @ApiProperty({ type: String, nullable: true, format: 'date-time' })
  created_at!: string | null;

  @ApiProperty({ type: String, nullable: true, format: 'date-time' })
  updated_at!: string | null;

  @ApiProperty({ enum: ClinicalProjection })
  projection!: ClinicalProjection;

  @ApiProperty({
    type: ClinicalEncounterContentDto,
    nullable: true,
    description:
      'Present only for the clinical projection. Null for the general projection and on create responses (the content is never echoed back).',
  })
  clinical!: ClinicalEncounterContentDto | null;
}

export class ClinicalEncounterCreateResultDto extends ClinicalEncounterDto {
  @ApiProperty({
    description: 'True when this response replays an earlier committed create',
  })
  replayed!: boolean;
}

/** Keyset page query shared by both clinical lists. */
export class ClinicalListQueryDto {
  @ApiProperty({
    format: 'uuid',
    description:
      'The exact learner. Every clinical read predicates tenant, the learner school leaf and the learner (FR-010).',
  })
  @IsUUID()
  learner_id!: string;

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

  @ApiPropertyOptional({
    maxLength: 256,
    description: 'Opaque next_cursor from the previous page',
  })
  @IsOptional()
  @IsString()
  @MaxLength(256)
  @Matches(/^[A-Za-z0-9_-]+$/, { message: 'cursor is not a valid cursor' })
  cursor?: string;

  @ApiPropertyOptional({ default: 25, minimum: 1, maximum: 100 })
  @IsOptional()
  @Transform(({ value }) => (value === undefined ? undefined : Number(value)))
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class ClinicalListEncountersQueryDto extends ClinicalListQueryDto {}

export class ClinicalListMedicationOrdersQueryDto extends ClinicalListQueryDto {}

export class ClinicalEncounterPageDto {
  @ApiProperty({ type: [ClinicalEncounterDto] })
  data!: ClinicalEncounterDto[];

  @ApiProperty({ type: String, nullable: true })
  next_cursor!: string | null;

  @ApiProperty({ minimum: 1, maximum: 100 })
  limit!: number;

  @ApiProperty({ enum: ClinicalProjection })
  projection!: ClinicalProjection;
}

/** Order references: only with the clinical read capability. */
export class ClinicalMedicationOrderContentDto {
  @ApiProperty({ maxLength: 64 })
  medication_ref!: string;

  @ApiProperty({ maxLength: 64 })
  dose_instruction_ref!: string;

  @ApiProperty({ maxLength: 64 })
  safety_review_ref!: string;
}

export class ClinicalMedicationOrderListItemDto {
  @ApiProperty({ enum: [1] })
  schema_version!: 1;

  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Identity shared by every version',
  })
  order_group_id!: string;

  @ApiProperty({ minimum: 1 })
  version_no!: number;

  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;

  @ApiProperty({ enum: ClinicalProjection })
  projection!: ClinicalProjection;

  @ApiProperty({
    type: ClinicalMedicationOrderContentDto,
    nullable: true,
    description: 'Present only for the clinical projection',
  })
  clinical!: ClinicalMedicationOrderContentDto | null;
}

export class ClinicalMedicationOrderPageDto {
  @ApiProperty({ type: [ClinicalMedicationOrderListItemDto] })
  data!: ClinicalMedicationOrderListItemDto[];

  @ApiProperty({ type: String, nullable: true })
  next_cursor!: string | null;

  @ApiProperty({ minimum: 1, maximum: 100 })
  limit!: number;

  @ApiProperty({ enum: ClinicalProjection })
  projection!: ClinicalProjection;
}

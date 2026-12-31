import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEmail,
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
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SecuritySchoolSelectionDto } from './security-school-selection.dto';

/**
 * Feature 33 (BPA-SECURITY-OPERATIONS) request DTOs. Tenant, leaf school and
 * the acting officer are ALWAYS server-derived; no DTO carries them. Every
 * mutation carries a client UUID used as its `intent_id` (replay-safe).
 */

/** Keyset list controls: default 25, at most 100. */
export class SecurityOpsCursorQueryDto extends SecuritySchoolSelectionDto {
  @ApiPropertyOptional({ default: 25, minimum: 1, maximum: 100 })
  @IsOptional()
  @Transform(({ value }) => Number.parseInt(String(value), 10))
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ description: 'Opaque next_cursor from a prior page' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  cursor?: string;
}

// ------------------------------------------------------------- visitors

/** FR-013: name and purpose always; optional identity only per procedure. */
export class SecurityOpsVisitorEntryCreateDto extends SecuritySchoolSelectionDto {
  @ApiProperty({ format: 'uuid', description: 'Client id; the intent_id' })
  @IsUUID()
  id!: string;

  @ApiProperty({ maxLength: 120 })
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  visitor_name!: string;

  @ApiProperty({ maxLength: 200 })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  purpose!: string;

  @ApiPropertyOptional({ maxLength: 120, description: 'Who is being visited' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  host_name?: string;

  @ApiPropertyOptional({
    maxLength: 60,
    description: 'Only when the school entry procedure names it',
  })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  id_document_number?: string;

  @ApiPropertyOptional({
    maxLength: 30,
    description: 'Only when the school entry procedure names it',
  })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  phone?: string;

  @ApiPropertyOptional({
    maxLength: 254,
    description: 'Only when the school entry procedure names it',
  })
  @IsOptional()
  @IsEmail()
  @MaxLength(254)
  email?: string;
}

export class SecurityOpsVisitorExitDto extends SecuritySchoolSelectionDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}

/** FR-015: a reasoned correction appended as history; never an overwrite. */
export class SecurityOpsVisitorCorrectionDto extends SecuritySchoolSelectionDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  reason!: string;

  @ApiPropertyOptional({ maxLength: 120 })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  visitor_name?: string;

  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  purpose?: string;

  @ApiPropertyOptional({ maxLength: 120 })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  host_name?: string;

  @ApiPropertyOptional({ maxLength: 60 })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  id_document_number?: string;

  @ApiPropertyOptional({ maxLength: 30 })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  phone?: string;

  @ApiPropertyOptional({ maxLength: 254 })
  @IsOptional()
  @IsEmail()
  @MaxLength(254)
  email?: string;
}

// --------------------------------------------------------------- rounds

/** FR-010 / FR-012: one checkpoint capture with provenance. */
export class SecurityOpsRoundObservationDto extends SecuritySchoolSelectionDto {
  @ApiProperty({ format: 'uuid', description: 'Client id; the intent_id' })
  @IsUUID()
  id!: string;

  @ApiProperty({ maxLength: 120, description: 'Coarse checkpoint label' })
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  checkpoint!: string;

  @ApiProperty({ description: 'Device-captured time (ISO 8601)' })
  @IsISO8601({ strict: true })
  captured_at!: string;

  @ApiProperty({ description: 'Whether a location fix was present' })
  @IsBoolean()
  location_present!: boolean;

  @ApiPropertyOptional({ enum: ['clear', 'issue'], default: 'clear' })
  @IsOptional()
  @IsIn(['clear', 'issue'])
  status?: 'clear' | 'issue';
}

// ------------------------------------------------------------ incidents

export class SecurityOpsIncidentActorDto extends SecuritySchoolSelectionDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid', description: 'Principal in the same school' })
  @IsUUID()
  principal_id!: string;

  @ApiProperty({ enum: ['handler', 'reviewer'] })
  @IsIn(['handler', 'reviewer'])
  role!: 'handler' | 'reviewer';

  @ApiProperty({ enum: ['add', 'end'] })
  @IsIn(['add', 'end'])
  action!: 'add' | 'end';
}

/** Typed reference (no attachments in release 1, OWNER-FILE-001). */
export class SecurityOpsTypedReferenceDto {
  @ApiProperty({ pattern: '^[a-z][a-z0-9_]{0,39}$' })
  @Matches(/^[a-z][a-z0-9_]{0,39}$/)
  kind!: string;

  @ApiProperty({ maxLength: 200 })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  reference!: string;
}

/** FR-006: an evidence version; a correction appends, never erases. */
export class SecurityOpsIncidentEvidenceDto extends SecuritySchoolSelectionDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ maxLength: 4000 })
  @IsString()
  @MinLength(1)
  @MaxLength(4000)
  description!: string;

  @ApiPropertyOptional({ type: [String], maxItems: 20 })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(120, { each: true })
  persons_involved?: string[];

  @ApiPropertyOptional({ type: [String], maxItems: 20 })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(120, { each: true })
  witnesses?: string[];

  @ApiPropertyOptional({ type: [SecurityOpsTypedReferenceDto], maxItems: 20 })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => SecurityOpsTypedReferenceDto)
  typed_references?: SecurityOpsTypedReferenceDto[];

  @ApiProperty({ maxLength: 500, description: 'Why this version exists' })
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  reason!: string;
}

// ---------------------------------------------------------- work orders

export class SecurityOpsWorkOrderCreateDto extends SecuritySchoolSelectionDto {
  @ApiProperty({ format: 'uuid', description: 'Client id; the intent_id' })
  @IsUUID()
  id!: string;

  @ApiProperty({ pattern: '^[a-z][a-z0-9_]{0,39}$' })
  @Matches(/^[a-z][a-z0-9_]{0,39}$/)
  type_code!: string;

  @ApiProperty({ maxLength: 200 })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title!: string;

  @ApiProperty({ maxLength: 120 })
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  location_label!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Informational link only; grants no maintenance access',
  })
  @IsOptional()
  @IsUUID()
  linked_security_incident_id?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  linked_maintenance_request_id?: string;
}

export class SecurityOpsWorkOrderAssignDto extends SecuritySchoolSelectionDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid', description: 'Assignee in the same school' })
  @IsUUID()
  assignee_id!: string;
}

export class SecurityOpsWorkOrderCompleteDto extends SecuritySchoolSelectionDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ type: [SecurityOpsTypedReferenceDto], maxItems: 20 })
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => SecurityOpsTypedReferenceDto)
  evidence!: SecurityOpsTypedReferenceDto[];
}

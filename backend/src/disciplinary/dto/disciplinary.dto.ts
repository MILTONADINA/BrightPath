import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsBoolean,
  IsUUID,
  IsOptional,
  IsDateString,
  IsNotEmpty,
  IsArray,
  ArrayMaxSize,
  Matches,
  MaxLength,
  IsInt,
  Min,
  Max,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';

// ============ INCIDENTS ============

export class DisciplinaryIncidentsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  studentId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(50)
  severity?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(50)
  status?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(50)
  incidentType?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  fromDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  toDate?: string;
}

// INV-CONTRACT-007 / INV-VERIFY-013: disciplinary classifier fields below
// persist to VARCHAR(50) columns. Keep every create/update/outcome writer at
// 50 so validation returns an actionable 400 before a multi-field write aborts.

// Swagger otherwise advertised the security-ops title/location payload for this
// student disciplinary route and omitted student_id/incident_date.
export class DisciplinaryCreateIncidentDto {
  @ApiProperty({ description: 'Student ID involved', format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiProperty({ description: 'Type of incident', example: 'fighting' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  incident_type!: string;

  @ApiProperty({ description: 'Incident description' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(5000)
  description!: string;

  @ApiProperty({ description: 'Severity level', example: 'major' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  severity!: string;

  @ApiProperty({ description: 'Date of the incident' })
  @IsDateString()
  incident_date!: string;

  @ApiPropertyOptional({ description: 'Location of incident' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  location?: string;

  @ApiPropertyOptional({ description: 'Witnesses' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  witnesses?: string;
}

export class UpdateIncidentDto {
  @ApiPropertyOptional({ description: 'Type of incident' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  incident_type?: string;

  @ApiPropertyOptional({ description: 'Incident description' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;

  @ApiPropertyOptional({ description: 'Severity level' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  severity?: string;

  @ApiPropertyOptional({ description: 'Incident status' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  status?: string;

  @ApiPropertyOptional({ description: 'Location of incident' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  location?: string;

  @ApiPropertyOptional({ description: 'Date the incident occurred' })
  @IsOptional()
  @IsDateString()
  incident_date?: string;

  @ApiPropertyOptional({ description: 'Witnesses to the incident' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  witnesses?: string;

  @ApiPropertyOptional({
    description: 'Whether the parent/guardian was notified',
  })
  @IsOptional()
  @IsBoolean()
  parent_notified?: boolean;

  @ApiPropertyOptional({ description: 'When the parent/guardian was notified' })
  @IsOptional()
  @IsDateString()
  notification_date?: string;

  @ApiPropertyOptional({ description: 'When the incident was resolved' })
  @IsOptional()
  @IsDateString()
  resolution_date?: string;

  @ApiPropertyOptional({ description: 'How the incident was resolved' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  resolution_notes?: string;
}

// ============ ACTIONS ============

export class CreateActionDto {
  @ApiProperty({ description: 'Related incident ID', format: 'uuid' })
  @IsUUID()
  incident_id!: string;

  @ApiProperty({ description: 'Type of action', example: 'detention' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  action_type!: string;

  @ApiProperty({ description: 'Action date' })
  @IsDateString()
  action_date!: string;

  @ApiPropertyOptional({ description: 'Duration in days' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(365)
  duration_days?: number;

  @ApiPropertyOptional({ description: 'Action description' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;

  @ApiPropertyOptional({ description: 'Additional notes' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  notes?: string;
}

export class UpdateActionDto {
  @ApiPropertyOptional({ description: 'Type of action' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  action_type?: string;

  @ApiPropertyOptional({ description: 'Action description' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;

  @ApiPropertyOptional({ description: 'Additional notes' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  notes?: string;
}

export class CompleteActionDto {
  @ApiPropertyOptional({ description: 'Completion notes' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  notes?: string;
}

// ============ HEARINGS ============

export class DisciplinaryHearingsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  incidentId?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  studentId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(50)
  status?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  upcoming?: boolean;
}

export class CreateHearingDto {
  @ApiProperty({ description: 'Related incident ID', format: 'uuid' })
  @IsUUID()
  incident_id!: string;

  @ApiProperty({ description: 'Hearing date' })
  @IsDateString()
  hearing_date!: string;

  @ApiProperty({ description: 'Decision status', example: 'pending' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  decision!: string;

  @ApiProperty({
    description: 'Panel members (array of names/roles)',
    example: ['Principal', 'HOD'],
    type: [String],
  })
  @IsArray()
  @IsString({ each: true })
  @ArrayMaxSize(50)
  @MaxLength(200, { each: true })
  panel_members!: string[];

  @ApiPropertyOptional({ description: 'Hearing venue/location' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  venue?: string;

  @ApiPropertyOptional({ description: 'Hearing time (HH:mm or HH:mm:ss)' })
  @IsOptional()
  @IsString()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/, {
    message: 'hearing_time must be HH:mm or HH:mm:ss',
  })
  @MaxLength(100)
  hearing_time?: string;

  @ApiPropertyOptional({ description: 'Decision rationale' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  decision_rationale?: string;

  @ApiPropertyOptional({ description: 'Presided by user ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  presided_by?: string;
}

export class UpdateHearingDto {
  @ApiPropertyOptional({ description: 'Hearing date' })
  @IsOptional()
  @IsDateString()
  hearing_date?: string;

  @ApiPropertyOptional({ description: 'Hearing venue' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  venue?: string;

  @ApiPropertyOptional({
    description: 'Panel members (array of names/roles)',
    example: ['Principal', 'HOD'],
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @ArrayMaxSize(50)
  @MaxLength(200, { each: true })
  panel_members?: string[];

  @ApiPropertyOptional({ description: 'Decision' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  decision?: string;

  @ApiPropertyOptional({ description: 'Decision rationale' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  decision_rationale?: string;
}

export class RecordHearingOutcomeDto {
  @ApiProperty({
    description: 'Decision made at hearing',
    example: 'suspension',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  decision!: string;

  @ApiProperty({ description: 'Notes on the decision' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(5000)
  notes!: string;

  @ApiPropertyOptional({ description: 'Sanction recommended' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  sanctionRecommended?: string;
}

// ============ SANCTIONS ============

export class DisciplinarySanctionsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  studentId?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  incidentId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(50)
  type?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(50)
  status?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  active?: boolean;
}

export class CreateSanctionDto {
  @ApiProperty({ description: 'Related incident ID', format: 'uuid' })
  @IsUUID()
  incident_id!: string;

  @ApiProperty({ description: 'Student ID', format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiProperty({ description: 'Type of sanction', example: 'suspension' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  sanction_type!: string;

  @ApiProperty({
    description:
      'FR-016: approval reference of the named human applying this sanction',
    maxLength: 100,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  approval_reference!: string;

  @ApiProperty({
    description:
      'US-60.5: the named human who approves this sanction; must differ from the executor',
    format: 'uuid',
  })
  @IsUUID()
  approver_user_id!: string;

  @ApiProperty({ description: 'Start date of sanction' })
  @IsDateString()
  start_date!: string;

  @ApiPropertyOptional({ description: 'Sanction status', example: 'active' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  status?: string;

  @ApiPropertyOptional({ description: 'End date of sanction' })
  @IsOptional()
  @IsDateString()
  end_date?: string;

  @ApiPropertyOptional({ description: 'Duration in days' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(365)
  duration_days?: number;

  @ApiPropertyOptional({ description: 'Hearing ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  hearing_id?: string;

  @ApiPropertyOptional({ description: 'Notes' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  notes?: string;

  @ApiPropertyOptional({ description: 'Conditions of sanction' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  conditions?: string;
}

export class UpdateSanctionDto {
  @ApiPropertyOptional({ description: 'Type of sanction' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  sanction_type?: string;

  @ApiPropertyOptional({ description: 'Status' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  status?: string;

  @ApiPropertyOptional({ description: 'Start date' })
  @IsOptional()
  @IsDateString()
  start_date?: string;

  @ApiPropertyOptional({ description: 'End date' })
  @IsOptional()
  @IsDateString()
  end_date?: string;

  @ApiPropertyOptional({ description: 'Notes' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  notes?: string;
}

export class CompleteSanctionDto {
  @ApiPropertyOptional({ description: 'Completion notes' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  notes?: string;
}

// ============ COUNSELING ============

export class CreateCounselingSessionDto {
  @ApiProperty({ description: 'Student ID', format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiProperty({ description: 'Reason for counseling session' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(5000)
  reason!: string;

  @ApiProperty({ description: 'Session date' })
  @IsDateString()
  session_date!: string;

  @ApiPropertyOptional({ description: 'Session type', example: 'individual' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  session_type?: string;

  @ApiPropertyOptional({ description: 'Session notes' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  notes?: string;

  @ApiPropertyOptional({ description: 'Recommendations' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  recommendations?: string;

  @ApiPropertyOptional({ description: 'Status', example: 'scheduled' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  status?: string;
}

export class UpdateCounselingSessionDto {
  @ApiPropertyOptional({ description: 'Session type' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  session_type?: string;

  @ApiPropertyOptional({ description: 'Session date' })
  @IsOptional()
  @IsDateString()
  session_date?: string;

  @ApiPropertyOptional({ description: 'Session notes' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  notes?: string;

  @ApiPropertyOptional({ description: 'Recommendations' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  recommendations?: string;

  @ApiPropertyOptional({ description: 'Reason' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  reason?: string;

  @ApiPropertyOptional({ description: 'Status' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  status?: string;
}

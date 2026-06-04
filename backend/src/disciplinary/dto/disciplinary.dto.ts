import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsUUID,
  IsOptional,
  IsDateString,
  IsNotEmpty,
  IsArray,
  ArrayMaxSize,
  MaxLength,
} from 'class-validator';

// ============ INCIDENTS ============

export class CreateIncidentDto {
  @ApiProperty({ description: 'Student ID involved', format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiProperty({ description: 'Type of incident', example: 'fighting' })
  @IsString()
  @IsNotEmpty()
  incident_type!: string;

  @ApiProperty({ description: 'Incident description' })
  @IsString()
  @IsNotEmpty()
  description!: string;

  @ApiProperty({ description: 'Severity level', example: 'major' })
  @IsString()
  @IsNotEmpty()
  severity!: string;

  @ApiProperty({ description: 'Date of the incident' })
  @IsDateString()
  incident_date!: string;

  @ApiPropertyOptional({ description: 'Incident status', example: 'reported' })
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional({ description: 'Location of incident' })
  @IsOptional()
  @IsString()
  location?: string;

  @ApiPropertyOptional({ description: 'Witnesses' })
  @IsOptional()
  @IsString()
  witnesses?: string;
}

export class UpdateIncidentDto {
  @ApiPropertyOptional({ description: 'Type of incident' })
  @IsOptional()
  @IsString()
  incident_type?: string;

  @ApiPropertyOptional({ description: 'Incident description' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ description: 'Severity level' })
  @IsOptional()
  @IsString()
  severity?: string;

  @ApiPropertyOptional({ description: 'Incident status' })
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional({ description: 'Location of incident' })
  @IsOptional()
  @IsString()
  location?: string;
}

// ============ ACTIONS ============

export class CreateActionDto {
  @ApiProperty({ description: 'Related incident ID', format: 'uuid' })
  @IsUUID()
  incident_id!: string;

  @ApiProperty({ description: 'Type of action', example: 'detention' })
  @IsString()
  @IsNotEmpty()
  action_type!: string;

  @ApiProperty({ description: 'Action date' })
  @IsDateString()
  action_date!: string;

  @ApiPropertyOptional({ description: 'Duration in days' })
  @IsOptional()
  duration_days?: number;

  @ApiPropertyOptional({ description: 'Action description' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ description: 'Additional notes' })
  @IsOptional()
  @IsString()
  notes?: string;
}

export class UpdateActionDto {
  @ApiPropertyOptional({ description: 'Type of action' })
  @IsOptional()
  @IsString()
  action_type?: string;

  @ApiPropertyOptional({ description: 'Action description' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ description: 'Additional notes' })
  @IsOptional()
  @IsString()
  notes?: string;
}

export class CompleteActionDto {
  @ApiPropertyOptional({ description: 'Completion notes' })
  @IsOptional()
  @IsString()
  notes?: string;
}

// ============ HEARINGS ============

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
  venue?: string;

  @ApiPropertyOptional({ description: 'Hearing time' })
  @IsOptional()
  @IsString()
  hearing_time?: string;

  @ApiPropertyOptional({ description: 'Decision rationale' })
  @IsOptional()
  @IsString()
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
  decision?: string;

  @ApiPropertyOptional({ description: 'Decision rationale' })
  @IsOptional()
  @IsString()
  decision_rationale?: string;
}

export class RecordHearingOutcomeDto {
  @ApiProperty({
    description: 'Decision made at hearing',
    example: 'suspension',
  })
  @IsString()
  @IsNotEmpty()
  decision!: string;

  @ApiProperty({ description: 'Notes on the decision' })
  @IsString()
  @IsNotEmpty()
  notes!: string;

  @ApiPropertyOptional({ description: 'Sanction recommended' })
  @IsOptional()
  @IsString()
  sanctionRecommended?: string;
}

// ============ SANCTIONS ============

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
  sanction_type!: string;

  @ApiProperty({ description: 'Start date of sanction' })
  @IsDateString()
  start_date!: string;

  @ApiPropertyOptional({ description: 'Sanction status', example: 'active' })
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional({ description: 'End date of sanction' })
  @IsOptional()
  @IsDateString()
  end_date?: string;

  @ApiPropertyOptional({ description: 'Duration in days' })
  @IsOptional()
  duration_days?: number;

  @ApiPropertyOptional({ description: 'Hearing ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  hearing_id?: string;

  @ApiPropertyOptional({ description: 'Notes' })
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiPropertyOptional({ description: 'Conditions of sanction' })
  @IsOptional()
  @IsString()
  conditions?: string;
}

export class UpdateSanctionDto {
  @ApiPropertyOptional({ description: 'Type of sanction' })
  @IsOptional()
  @IsString()
  sanction_type?: string;

  @ApiPropertyOptional({ description: 'Status' })
  @IsOptional()
  @IsString()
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
  notes?: string;
}

export class CompleteSanctionDto {
  @ApiPropertyOptional({ description: 'Completion notes' })
  @IsOptional()
  @IsString()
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
  reason!: string;

  @ApiProperty({ description: 'Session date' })
  @IsDateString()
  session_date!: string;

  @ApiPropertyOptional({ description: 'Session type', example: 'individual' })
  @IsOptional()
  @IsString()
  session_type?: string;

  @ApiPropertyOptional({ description: 'Session notes' })
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiPropertyOptional({ description: 'Recommendations' })
  @IsOptional()
  @IsString()
  recommendations?: string;

  @ApiPropertyOptional({ description: 'Status', example: 'scheduled' })
  @IsOptional()
  @IsString()
  status?: string;
}

export class UpdateCounselingSessionDto {
  @ApiPropertyOptional({ description: 'Session type' })
  @IsOptional()
  @IsString()
  session_type?: string;

  @ApiPropertyOptional({ description: 'Session date' })
  @IsOptional()
  @IsDateString()
  session_date?: string;

  @ApiPropertyOptional({ description: 'Session notes' })
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiPropertyOptional({ description: 'Recommendations' })
  @IsOptional()
  @IsString()
  recommendations?: string;

  @ApiPropertyOptional({ description: 'Reason' })
  @IsOptional()
  @IsString()
  reason?: string;

  @ApiPropertyOptional({ description: 'Status' })
  @IsOptional()
  @IsString()
  status?: string;
}

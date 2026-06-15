import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsUUID,
  IsOptional,
  IsNumber,
  IsInt,
  IsBoolean,
  IsDateString,
  IsNotEmpty,
  IsEmail,
  Min,
  Max,
  MaxLength,
} from 'class-validator';

// ============ COMPETENCY UNITS ============

export class CreateCompetencyUnitDto {
  @ApiProperty({ description: 'Unit name', example: 'Electrical Installation' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name!: string;

  @ApiPropertyOptional({ description: 'Unit code', example: 'EI-101' })
  @IsOptional()
  @IsString()
  code?: string;

  @ApiPropertyOptional({ description: 'Description' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ description: 'Program ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  program_id?: string;

  @ApiPropertyOptional({ description: 'Level (1-5)', example: 3 })
  @IsOptional()
  @IsInt()
  level?: number;

  @ApiPropertyOptional({ description: 'Credit hours' })
  @IsOptional()
  @IsInt()
  credit_hours?: number;
}

export class UpdateCompetencyUnitDto {
  @ApiPropertyOptional({ description: 'Unit name' })
  @IsOptional()
  @IsString()
  name?: string;
  @ApiPropertyOptional({ description: 'Code' })
  @IsOptional()
  @IsString()
  code?: string;
  @ApiPropertyOptional({ description: 'Description' })
  @IsOptional()
  @IsString()
  description?: string;
  @ApiPropertyOptional({ description: 'Level' })
  @IsOptional()
  @IsInt()
  level?: number;
  @ApiPropertyOptional({ description: 'Credit hours' })
  @IsOptional()
  @IsInt()
  credit_hours?: number;
  @ApiPropertyOptional({ description: 'Active status' })
  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}

export class CompetencyUnitsQueryDto {
  @ApiPropertyOptional({ description: 'Filter by program', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  programId?: string;
  @ApiPropertyOptional({ description: 'Filter by level' })
  @IsOptional()
  @IsString()
  level?: string;
  @ApiPropertyOptional({ description: 'Search by name' })
  @IsOptional()
  @IsString()
  search?: string;
}

// ============ COMPETENCY ASSESSMENTS ============

export class CreateCompetencyAssessmentDto {
  @ApiProperty({ description: 'Student ID', format: 'uuid' })
  @IsUUID()
  student_id!: string;
  // R13-01: schema column is `unit_id` (competency_assessments.unit_id), not
  // `competency_unit_id`. The previous name was spread verbatim into the Prisma
  // create, sending an unknown field and OMITTING the required `unit_id`, so the
  // create always threw before persisting. Use the real column name.
  @ApiProperty({ description: 'Competency unit ID', format: 'uuid' })
  @IsUUID()
  unit_id!: string;
  // Required FK on the table (no DB default) — must travel in the body so the
  // create supplies it; validated tenant-scoped in the service (404 on foreign).
  @ApiProperty({ description: 'Program enrollment ID', format: 'uuid' })
  @IsUUID()
  enrollment_id!: string;
  @ApiPropertyOptional({
    description: 'Theory result',
    enum: ['competent', 'not_yet_competent', 'absent'],
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  theory_result?: string;
  @ApiPropertyOptional({
    description: 'Practical result',
    enum: ['competent', 'not_yet_competent', 'absent'],
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  practical_result?: string;
  @ApiPropertyOptional({ description: 'Assessment date' })
  @IsOptional()
  @IsDateString()
  assessment_date?: string;
  @ApiPropertyOptional({ description: 'Assessor feedback' })
  @IsOptional()
  @IsString()
  feedback?: string;
  @ApiPropertyOptional({ description: 'Attempt number', example: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  attempt_number?: number;
}

// R32-01: the prior fields (result/score/notes) are NOT columns on
// competency_assessments — they were spread verbatim into prisma.update via
// `...data`, sending unknown arguments and throwing PrismaClientValidationError
// (-> 500) on any PATCH /tvet/assessments/:id. Realign to the REAL columns,
// matching CreateCompetencyAssessmentDto's validators/types (all optional for
// an update). The service recomputes overall_result when theory/practical move.
export class UpdateCompetencyAssessmentDto {
  @ApiPropertyOptional({
    description: 'Theory result',
    enum: ['competent', 'not_yet_competent', 'absent'],
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  theory_result?: string;
  @ApiPropertyOptional({
    description: 'Practical result',
    enum: ['competent', 'not_yet_competent', 'absent'],
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  practical_result?: string;
  @ApiPropertyOptional({ description: 'Assessment date' })
  @IsOptional()
  @IsDateString()
  assessment_date?: string;
  @ApiPropertyOptional({ description: 'Assessor feedback' })
  @IsOptional()
  @IsString()
  feedback?: string;
}

export class AssessmentsQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  studentId?: string;
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  unitId?: string;
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  assessorId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() result?: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString() fromDate?: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString() toDate?: string;
}

// ============ INDUSTRY ATTACHMENTS ============

// R51-01: fields mirror the portal "Create Attachment" form + the real
// industry_attachments columns. enrollment_id is the required FK (derived from
// the student server-side when omitted); supervisor_phone/email map to the
// company_contact_* columns. company_name/start_date/end_date are NOT-NULL.
export class CreateAttachmentDto {
  @ApiProperty({ description: 'Student ID', format: 'uuid' })
  @IsUUID()
  student_id!: string;
  @ApiPropertyOptional({
    description:
      'TVET program enrollment ID (derived from the student if omitted)',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  enrollment_id?: string;
  @ApiProperty({ description: 'Company/organization name', maxLength: 255 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  company_name!: string;
  @ApiPropertyOptional({ description: 'Company address' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  company_address?: string;
  @ApiPropertyOptional({ description: 'Supervisor name', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  supervisor_name?: string;
  @ApiPropertyOptional({ description: 'Supervisor phone', maxLength: 20 })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  supervisor_phone?: string;
  @ApiPropertyOptional({ description: 'Supervisor email', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  supervisor_email?: string;
  @ApiProperty({ description: 'Start date (ISO)' })
  @IsDateString()
  start_date!: string;
  @ApiProperty({ description: 'End date (ISO)' })
  @IsDateString()
  end_date!: string;
  @ApiPropertyOptional({ description: 'Status', maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  status?: string;
}

export class UpdateAttachmentDto {
  @ApiPropertyOptional() @IsOptional() @IsString() company_name?: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString() start_date?: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString() end_date?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() status?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() notes?: string;
}

export class AttachmentsQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  studentId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() status?: string;
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  supervisorId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() upcoming?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() ongoing?: string;
}

export class CompleteAttachmentDto {
  @ApiProperty({ description: 'Final evaluation score (0-100)' })
  @IsNumber()
  @Min(0)
  @Max(100)
  evaluationScore!: number;
}

export class GradeAttachmentDto {
  @ApiProperty({ description: 'Industry supervisor score (0-100)' })
  @IsNumber()
  @Min(0)
  @Max(100)
  industry_supervisor_score!: number;
  @ApiProperty({ description: 'Institution assessor score (0-100)' })
  @IsNumber()
  @Min(0)
  @Max(100)
  institution_assessor_score!: number;
}

// ============ LOGBOOK ============

export class CreateLogbookEntryDto {
  @ApiProperty({ description: 'Entry date' })
  @IsDateString()
  entry_date!: string;
  @ApiPropertyOptional({ description: 'Activities performed' })
  @IsOptional()
  @IsString()
  activities?: string;
  @ApiPropertyOptional({ description: 'Skills learned' })
  @IsOptional()
  @IsString()
  skills_learned?: string;
  @ApiPropertyOptional({ description: 'Challenges faced' })
  @IsOptional()
  @IsString()
  challenges?: string;
  @ApiPropertyOptional({ description: 'Supervisor comments' })
  @IsOptional()
  @IsString()
  supervisor_comments?: string;
  @ApiPropertyOptional({ description: 'Hours worked' })
  @IsOptional()
  @IsNumber()
  hours?: number;
}

export class UpdateLogbookEntryDto {
  @ApiPropertyOptional() @IsOptional() @IsString() activities?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() skills_learned?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() challenges?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() supervisor_comments?: string;
  @ApiPropertyOptional() @IsOptional() @IsNumber() hours?: number;
}

/**
 * Flat logbook-entry create body posted by the portal's AttachmentLogbooks
 * page (POST /tvet/logbook-entries) — the attachment id travels in the body
 * and maps directly to the attachment_logbooks columns.
 */
export class CreateLogbookEntriesDto {
  @ApiProperty({ description: 'Industry attachment ID', format: 'uuid' })
  @IsUUID()
  attachment_id!: string;

  @ApiProperty({ description: 'Entry date' })
  @IsDateString()
  entry_date!: string;

  @ApiProperty({ description: 'Activities performed (required)' })
  @IsString()
  @IsNotEmpty()
  activities_description!: string;

  @ApiPropertyOptional({ description: 'Skills learned' })
  @IsOptional()
  @IsString()
  skills_learned?: string;

  @ApiPropertyOptional({ description: 'Week number' })
  @IsOptional()
  @IsInt()
  week_number?: number;

  @ApiPropertyOptional({ description: 'Supervisor comments' })
  @IsOptional()
  @IsString()
  supervisor_comments?: string;
}

// ============ TRADES ============

export class CreateTradeDto {
  @ApiProperty({ description: 'Trade name', example: 'Automotive Engineering' })
  @IsString()
  @IsNotEmpty()
  name!: string;
  @ApiProperty({ description: 'Trade code', example: 'AE' })
  @IsString()
  @IsNotEmpty()
  code!: string;
  @ApiPropertyOptional({ description: 'Category' })
  @IsOptional()
  @IsString()
  trade_category?: string;
  @ApiPropertyOptional({ description: 'Description' })
  @IsOptional()
  @IsString()
  description?: string;
}

export class UpdateTradeDto {
  @ApiPropertyOptional() @IsOptional() @IsString() name?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() code?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() trade_category?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() description?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() is_active?: boolean;
}

// ============ INDUSTRY PARTNERS ============

export class CreatePartnerDto {
  @ApiProperty({ description: 'Company name' })
  @IsString()
  @IsNotEmpty()
  company_name!: string;
  @ApiPropertyOptional({ description: 'Industry sector' })
  @IsOptional()
  @IsString()
  industry_sector?: string;
  @ApiPropertyOptional({ description: 'Contact person name' })
  @IsOptional()
  @IsString()
  contact_person?: string;
  @ApiPropertyOptional({ description: 'Contact email' })
  @IsOptional()
  @IsEmail()
  contact_email?: string;
  @ApiPropertyOptional({ description: 'Contact phone' })
  @IsOptional()
  @IsString()
  contact_phone?: string;
  @ApiPropertyOptional({ description: 'City' })
  @IsOptional()
  @IsString()
  city?: string;
  @ApiPropertyOptional({ description: 'Max attachment slots' })
  @IsOptional()
  @IsInt()
  max_attachment_slots?: number;
}

export class UpdatePartnerDto {
  @ApiPropertyOptional() @IsOptional() @IsString() company_name?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() industry_sector?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() contact_person?: string;
  @ApiPropertyOptional() @IsOptional() @IsEmail() contact_email?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() contact_phone?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() city?: string;
  @ApiPropertyOptional() @IsOptional() @IsInt() max_attachment_slots?: number;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() is_active?: boolean;
}

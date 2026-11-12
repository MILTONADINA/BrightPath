import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsUUID,
  IsOptional,
  IsNumber,
  IsInt,
  IsBoolean,
  IsDateString,
  IsIn,
  IsNotEmpty,
  IsEmail,
  Min,
  Max,
  MaxLength,
  Matches,
} from 'class-validator';
import { Transform } from 'class-transformer';

// R91: the persisted competency result vocabulary. tvet-assessments.service
// derives overall_result purely from `=== 'competent'`, so a free-text result
// silently degraded every record to not_yet_competent. Constrain at the edge.
const COMPETENCY_RESULTS = [
  'competent',
  'not_yet_competent',
  'absent',
] as const;

export class TvetCatalogPageQueryDto {
  @ApiPropertyOptional({
    description: 'Number of records per page',
    default: 100,
    minimum: 1,
    maximum: 100,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  @Transform(({ value }) => Number.parseInt(String(value), 10))
  limit?: number = 100;

  @ApiPropertyOptional({ description: 'Opaque cursor from the previous page' })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  after?: string;
}

export class TvetCatalogQueryDto extends TvetCatalogPageQueryDto {}

// ============ COMPETENCY UNITS ============

// R55-sib: the prior fields (name/code/credit_hours/is_active) are NOT columns
// on competency_units — they were spread verbatim into prisma.create/update via
// an `as unknown as Prisma...` cast, so every create OMITTED the NOT-NULL
// columns (program_id/unit_code/unit_title/total_hours/level) and sent unknown
// args → PrismaClientValidationError (500) on both POST and PATCH. Realigned to
// the REAL columns (the wired portal CompetencyUnit type already uses them).
export class CreateCompetencyUnitDto {
  @ApiProperty({ description: 'Program ID', format: 'uuid' })
  @IsUUID()
  program_id!: string;

  @ApiProperty({ description: 'Unit code', example: 'EI-101', maxLength: 50 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  unit_code!: string;

  @ApiProperty({
    description: 'Unit title',
    example: 'Electrical Installation',
    maxLength: 255,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  unit_title!: string;

  @ApiPropertyOptional({ description: 'Description', maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional({ description: 'Theory hours', example: 40 })
  @IsOptional()
  @IsInt()
  @Min(0)
  // INV-CONTRACT-007 / INV-VERIFY-013: competency-unit hour fields are int4;
  // bound every create/update writer before Prisma can raise 22003.
  @Max(100_000)
  theory_hours?: number;

  @ApiPropertyOptional({ description: 'Practical hours', example: 60 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100_000)
  practical_hours?: number;

  @ApiProperty({ description: 'Total hours', example: 100 })
  @IsInt()
  @Min(0)
  @Max(100_000)
  total_hours!: number;

  @ApiProperty({ description: 'Level (1-5)', example: 3 })
  @IsInt()
  @Min(1)
  @Max(10)
  level!: number;

  @ApiPropertyOptional({
    description: 'Whether the unit is core',
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  is_core?: boolean;

  @ApiPropertyOptional({ description: 'Learning outcomes', maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  learning_outcomes?: string;

  @ApiPropertyOptional({ description: 'Assessment criteria', maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  assessment_criteria?: string;
}

export class UpdateCompetencyUnitDto {
  @ApiPropertyOptional({ description: 'Program ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  program_id?: string;
  @ApiPropertyOptional({ description: 'Unit code', maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  unit_code?: string;
  @ApiPropertyOptional({ description: 'Unit title', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  unit_title?: string;
  @ApiPropertyOptional({ description: 'Description', maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;
  @ApiPropertyOptional({ description: 'Theory hours' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100_000)
  theory_hours?: number;
  @ApiPropertyOptional({ description: 'Practical hours' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100_000)
  practical_hours?: number;
  @ApiPropertyOptional({ description: 'Total hours' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100_000)
  total_hours?: number;
  @ApiPropertyOptional({ description: 'Level' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10)
  level?: number;
  @ApiPropertyOptional({ description: 'Whether the unit is core' })
  @IsOptional()
  @IsBoolean()
  is_core?: boolean;
  @ApiPropertyOptional({ description: 'Learning outcomes', maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  learning_outcomes?: string;
  @ApiPropertyOptional({ description: 'Assessment criteria', maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  assessment_criteria?: string;
}

export class CompetencyUnitsQueryDto extends TvetCatalogPageQueryDto {
  @ApiPropertyOptional({ description: 'Filter by program', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  programId?: string;
  @ApiPropertyOptional({ description: 'Filter by level (digits only)' })
  @IsOptional()
  @IsString()
  @Matches(/^\d+$/, { message: 'level must be a positive integer' })
  level?: string;
  @ApiPropertyOptional({ description: 'Search by name', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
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
    enum: COMPETENCY_RESULTS,
  })
  @IsOptional()
  @IsString()
  @IsIn(COMPETENCY_RESULTS)
  @MaxLength(50)
  theory_result?: string;
  @ApiPropertyOptional({
    description: 'Practical result',
    enum: COMPETENCY_RESULTS,
  })
  @IsOptional()
  @IsString()
  @IsIn(COMPETENCY_RESULTS)
  @MaxLength(50)
  practical_result?: string;
  @ApiPropertyOptional({ description: 'Assessment date' })
  @IsOptional()
  @IsDateString()
  assessment_date?: string;
  @ApiPropertyOptional({ description: 'Assessor feedback', maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  feedback?: string;
  @ApiPropertyOptional({ description: 'Attempt number', example: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  // competency_assessments.attempt_number is int4; bound the create writer.
  @Max(10_000)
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
    enum: COMPETENCY_RESULTS,
  })
  @IsOptional()
  @IsString()
  @IsIn(COMPETENCY_RESULTS)
  @MaxLength(50)
  theory_result?: string;
  @ApiPropertyOptional({
    description: 'Practical result',
    enum: COMPETENCY_RESULTS,
  })
  @IsOptional()
  @IsString()
  @IsIn(COMPETENCY_RESULTS)
  @MaxLength(50)
  practical_result?: string;
  @ApiPropertyOptional({ description: 'Assessment date' })
  @IsOptional()
  @IsDateString()
  assessment_date?: string;
  @ApiPropertyOptional({ description: 'Assessor feedback', maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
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
  @ApiPropertyOptional({ maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  result?: string;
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
  @IsEmail()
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

  @ApiPropertyOptional({
    description: 'Industry site (industry partner) hosting the placement',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  site_partner_id?: string;
}

// R55-sib: `notes` is NOT a column on industry_attachments — when present in a
// PATCH it was spread verbatim into prisma.update via `...data` and threw
// PrismaClientValidationError (500). Dropped so the DTO matches the real
// columns; the service now maps an explicit allowlist (see updateAttachment).
export class UpdateAttachmentDto {
  @ApiPropertyOptional({ maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  company_name?: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString() start_date?: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString() end_date?: string;
  // R63: `status` removed — it bypassed the approve/start/complete/grade state
  // machine (which stamps approved_by/final_score). Use those endpoints instead.
}

export class AttachmentsQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  studentId?: string;
  @ApiPropertyOptional({ maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  status?: string;
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  supervisorId?: string;
  @ApiPropertyOptional({ maxLength: 5 })
  @IsOptional()
  @IsString()
  @MaxLength(5)
  upcoming?: string;
  @ApiPropertyOptional({ maxLength: 5 })
  @IsOptional()
  @IsString()
  @MaxLength(5)
  ongoing?: string;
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

// Nested-route logbook bodies (POST /tvet/attachments/:id/logbook,
// PATCH /tvet/logbook/:id). These map 1:1 to the `attachment_logbooks`
// columns (schema.prisma) — keep them aligned or whitelist/NOT-NULL drift
// breaks the route. `activities_description` is the NOT-NULL column the portal
// sends; there is no `activities`/`challenges`/`hours` column.
export class CreateLogbookEntryDto {
  @ApiProperty({ description: 'Entry date' })
  @IsDateString()
  entry_date!: string;
  @ApiProperty({
    description: 'Activities performed (required)',
    maxLength: 2000,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  activities_description!: string;
  @ApiPropertyOptional({ description: 'Skills learned', maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  skills_learned?: string;
  @ApiPropertyOptional({ description: 'Week number' })
  @IsOptional()
  @IsInt()
  @Min(0)
  // attachment_logbooks.week_number is int4; mirror CreateLogbookEntriesDto's
  // established 0..104 domain on both nested-route writers.
  @Max(104)
  week_number?: number;
  @ApiPropertyOptional({ description: 'Supervisor comments', maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  supervisor_comments?: string;
  @ApiPropertyOptional({
    description: 'Supervisor signature URL',
    maxLength: 2048,
  })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  supervisor_signature_url?: string;
}

export class UpdateLogbookEntryDto {
  @ApiPropertyOptional() @IsOptional() @IsDateString() entry_date?: string;
  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  activities_description?: string;
  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  skills_learned?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(104)
  week_number?: number;
  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  supervisor_comments?: string;
  @ApiPropertyOptional({ maxLength: 2048 })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  supervisor_signature_url?: string;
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

  @ApiProperty({
    description: 'Activities performed (required)',
    maxLength: 2000,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  activities_description!: string;

  @ApiPropertyOptional({ description: 'Skills learned', maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  skills_learned?: string;

  @ApiPropertyOptional({ description: 'Hours worked (0-24)' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(24)
  hours_worked?: number;

  @ApiPropertyOptional({ description: 'Week number' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(104)
  week_number?: number;

  @ApiPropertyOptional({ description: 'Supervisor comments', maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  supervisor_comments?: string;
}

// ============ TRADES ============

export class CreateTradeDto {
  @ApiProperty({
    description: 'Trade name',
    example: 'Automotive Engineering',
    maxLength: 255,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name!: string;
  @ApiProperty({ description: 'Trade code', example: 'AE', maxLength: 50 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  code!: string;
  @ApiPropertyOptional({ description: 'Category', maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  trade_category?: string;
  @ApiPropertyOptional({ description: 'Description', maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;
}

export class UpdateTradeDto {
  @ApiPropertyOptional({ maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;
  @ApiPropertyOptional({ maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  code?: string;
  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  trade_category?: string;
  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() is_active?: boolean;
}

// ============ INDUSTRY PARTNERS ============

export class CreatePartnerDto {
  @ApiProperty({ description: 'Company name', maxLength: 255 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  company_name!: string;
  @ApiPropertyOptional({ description: 'Industry sector', maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  industry_sector?: string;
  @ApiPropertyOptional({ description: 'Contact person name', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  contact_person?: string;
  @ApiPropertyOptional({ description: 'Contact email' })
  @IsOptional()
  @IsEmail()
  contact_email?: string;
  @ApiPropertyOptional({ description: 'Contact phone', maxLength: 20 })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  contact_phone?: string;
  @ApiPropertyOptional({ description: 'City', maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  city?: string;
  @ApiPropertyOptional({ description: 'Max attachment slots' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10_000)
  max_attachment_slots?: number;
}

export class UpdatePartnerDto {
  @ApiPropertyOptional({ maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  company_name?: string;
  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  industry_sector?: string;
  @ApiPropertyOptional({ maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  contact_person?: string;
  @ApiPropertyOptional() @IsOptional() @IsEmail() contact_email?: string;
  @ApiPropertyOptional({ maxLength: 20 })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  contact_phone?: string;
  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  city?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10_000)
  max_attachment_slots?: number;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() is_active?: boolean;
}

// ============ PLACEMENTS ============

const PLACEMENT_STATUSES = [
  'pending',
  'active',
  'completed',
  'cancelled',
] as const;

export class PlacementsQueryDto extends TvetCatalogPageQueryDto {
  @ApiPropertyOptional({
    description: 'Filter placements by status',
    enum: PLACEMENT_STATUSES,
  })
  @IsOptional()
  @IsIn(PLACEMENT_STATUSES)
  status?: (typeof PLACEMENT_STATUSES)[number];
}

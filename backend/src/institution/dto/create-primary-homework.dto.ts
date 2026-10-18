import {
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  IsDateString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Create-homework payload for the primary dashboard. Backed by lms_assignments
 * (there is no dedicated homework_assignments table). The portal's
 * HomeworkAssignment shape carries a few fields with no lms_assignments column
 * (assigned_date, estimated_minutes, status, assigned_by); they are accepted
 * here so the global forbidNonWhitelisted pipe does not 400 the portal payload,
 * but are NOT persisted — assigned_date/created_at default to now(), assigned_by
 * is derived server-side from the JWT (created_by), and status is derived from
 * due_date on read. Only class_id/subject_id/title/description/due_date/max_points
 * map to real columns.
 */
export class CreatePrimaryHomeworkDto {
  @ApiProperty({
    description: 'Class this homework is assigned to',
    format: 'uuid',
  })
  @IsUUID()
  class_id!: string;

  @ApiProperty({
    description: 'Subject this homework belongs to',
    format: 'uuid',
  })
  @IsUUID()
  subject_id!: string;

  @ApiProperty({ description: 'Homework title', maxLength: 500 })
  @IsString()
  @MaxLength(500)
  title!: string;

  @ApiPropertyOptional({
    description: 'Homework description',
    maxLength: 10000,
  })
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  description?: string;

  @ApiPropertyOptional({ description: 'Due date (ISO 8601)' })
  @IsOptional()
  @IsDateString()
  due_date?: string;

  @ApiPropertyOptional({
    description: 'Maximum points (maps to lms_assignments.max_score)',
    minimum: 0,
    maximum: 9999.99,
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  // lms_assignments.max_score is DECIMAL(6,2) (baseline migration.sql:3856,
  // schema.prisma:3161) — it admits at most 9999.99. The old @Max(1000000)
  // let 10000+ pass validation and then blew up inside Prisma as an unmapped
  // numeric-overflow, which prisma-error.mapper.ts leaves at an opaque 500.
  // Bound at the column max (matching the sibling DTO on the SAME column,
  // lms/dto/create-lms-assignment.dto.ts:62) so a fat-fingered value is a
  // field-level 400 instead.
  @Max(9999.99)
  max_points?: number;

  // ---- Accepted-but-not-persisted (no backing column) -------------------
  @ApiPropertyOptional({
    description: 'Ignored — assignment date defaults to now()',
  })
  @IsOptional()
  @IsDateString()
  assigned_date?: string;

  @ApiPropertyOptional({ description: 'Ignored — no estimated_minutes column' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100000)
  estimated_minutes?: number;

  @ApiPropertyOptional({
    description: 'Ignored — status is derived from due_date on read',
  })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  status?: string;

  @ApiPropertyOptional({
    description: 'Ignored — derived server-side from the JWT',
  })
  @IsOptional()
  @IsUUID()
  assigned_by?: string;
}

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsOptional,
  IsUUID,
  IsString,
  IsBoolean,
  IsNumber,
  IsDateString,
  MaxLength,
  Min,
  Max,
} from 'class-validator';

/**
 * Body for POST /lms/assignments.
 *
 * Mirrors the portal's `AssignmentInput` (LMSAssignment minus the server-owned
 * id/tenant_id/created_at/updated_at). `created_by` is accepted for wire
 * compatibility but IGNORED — the creator is always resolved from the JWT.
 * Column widths: title VarChar(500); max_score Decimal(6,2) → ≤ 9999.99;
 * late_penalty_percent Decimal(5,2), constrained to a 0-100 percent.
 */
export class CreateLmsAssignmentDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  course_id?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  course_offering_id?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  subject_id?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  class_id?: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @MaxLength(500)
  title!: string;

  @ApiProperty({ maxLength: 10000 })
  @IsString()
  @MaxLength(10000)
  description!: string;

  @ApiPropertyOptional({ maxLength: 10000 })
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  instructions?: string;

  @ApiPropertyOptional({ minimum: 0, maximum: 9999.99 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(9999.99)
  max_score?: number;

  @ApiPropertyOptional({ format: 'date-time' })
  @IsOptional()
  @IsDateString()
  due_date?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  allow_late_submission?: boolean;

  @ApiPropertyOptional({ minimum: 0, maximum: 100 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  late_penalty_percent?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  is_published?: boolean;

  /** Accepted for wire compatibility; ignored — creator comes from the JWT. */
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  created_by?: string;
}

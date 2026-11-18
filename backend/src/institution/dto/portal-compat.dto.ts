import {
  IsString,
  IsOptional,
  IsUUID,
  IsDateString,
  IsNumber,
  Min,
  Max,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * DTOs for the portal-compat `/preprimary/*` and `/primary/*` mutation routes.
 * The student id arrives in the path, so these bodies do NOT carry student_id.
 */

export class PortalDailyReportDto {
  @ApiProperty({ description: 'Report date (ISO 8601)' })
  @IsDateString()
  date!: string;

  @ApiPropertyOptional({ description: 'Student mood' })
  @IsString()
  @IsOptional()
  @MaxLength(50)
  mood?: string;

  @ApiPropertyOptional({ description: 'Learning highlights', maxLength: 5000 })
  @IsString()
  @IsOptional()
  @MaxLength(5000)
  highlights?: string;

  @ApiPropertyOptional({ description: 'Areas to work on', maxLength: 5000 })
  @IsString()
  @IsOptional()
  @MaxLength(5000)
  areas_to_work_on?: string;

  @ApiPropertyOptional({ description: 'Teacher notes', maxLength: 5000 })
  @IsString()
  @IsOptional()
  @MaxLength(5000)
  teacher_notes?: string;

  @ApiPropertyOptional({ description: 'Meals summary', maxLength: 5000 })
  @IsString()
  @IsOptional()
  @MaxLength(5000)
  meals_summary?: string;

  @ApiPropertyOptional({ description: 'Nap summary' })
  @IsString()
  @MaxLength(50)
  @IsOptional()
  nap_summary?: string;

  @ApiPropertyOptional({ description: 'Bathroom notes', maxLength: 5000 })
  @IsString()
  @IsOptional()
  @MaxLength(5000)
  bathroom_notes?: string;
}

export class SendDailyReportDto {
  @ApiProperty({ description: 'Report date (ISO 8601)' })
  @IsDateString()
  date!: string;
}

export class PortalMilestoneProgressDto {
  @ApiProperty({ description: 'Milestone identifier', format: 'uuid' })
  @IsUUID()
  milestoneId!: string;

  @ApiProperty({ description: 'Milestone status' })
  @IsString()
  @MaxLength(50)
  status!: string;

  @ApiPropertyOptional({
    description: 'Notes on milestone progress',
    maxLength: 5000,
  })
  @IsString()
  @IsOptional()
  @MaxLength(5000)
  notes?: string;
}

export class PortalReadingAssessmentDto {
  @ApiProperty({ description: 'Reading level' })
  @IsString()
  @MaxLength(100)
  reading_level!: string;

  @ApiPropertyOptional({ description: 'Fluency (words per minute)' })
  @IsNumber()
  @IsOptional()
  @Min(0)
  // Cap so an out-of-int4-range value 400s instead of overflowing the column.
  @Max(100_000)
  fluency_wpm?: number;

  @ApiPropertyOptional({ description: 'Accuracy percentage' })
  @IsNumber()
  @IsOptional()
  @Min(0)
  @Max(100)
  accuracy_percent?: number;
}

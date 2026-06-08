import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsUUID,
  IsOptional,
  IsEnum,
  MaxLength,
} from 'class-validator';

/** Welfare concern category — mirrors the welfare_records_category_check. */
export enum WelfareCategory {
  MENTAL_HEALTH = 'mental_health',
  FAMILY = 'family',
  FINANCIAL = 'financial',
  SOCIAL = 'social',
  HEALTH = 'health',
  OTHER = 'other',
}

/** Welfare severity — mirrors the welfare_records_severity_check. */
export enum WelfareSeverity {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  CRITICAL = 'critical',
}

/** Welfare case status — mirrors the welfare_records_status_check. */
export enum WelfareStatus {
  OPEN = 'open',
  MONITORING = 'monitoring',
  RESOLVED = 'resolved',
  REFERRED = 'referred',
}

/**
 * Report a student welfare concern.
 *
 * `tenant_id` is derived from the authenticated caller (never the body), and
 * the authoritative reporter is captured in the audit log. `reported_by` here
 * is the optional free-text label the portal's "Reported By" field provides.
 */
export class CreateWelfareRecordDto {
  @ApiProperty({ description: 'Student UUID', format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiProperty({ description: 'Concern category', enum: WelfareCategory })
  @IsEnum(WelfareCategory)
  category!: WelfareCategory;

  @ApiProperty({ description: 'Concern severity', enum: WelfareSeverity })
  @IsEnum(WelfareSeverity)
  severity!: WelfareSeverity;

  @ApiPropertyOptional({ description: 'Situation details.' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;

  @ApiPropertyOptional({
    description: 'Free-text label of who reported the concern.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  reported_by?: string;
}

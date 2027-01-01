import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  Min,
} from 'class-validator';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** POST /hr/employments/:id/partitions/:partition: only that partition's fields. */
export class EmploymentPartitionWriteDto {
  @ApiProperty()
  @IsUUID()
  intent_id!: string;

  @ApiPropertyOptional({ maxLength: 40 })
  @IsOptional()
  @IsString()
  @Length(1, 40)
  phone?: string;

  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @IsString()
  @Length(1, 200)
  address_line?: string;

  @ApiPropertyOptional({ enum: ['national_id', 'passport', 'work_permit'] })
  @IsOptional()
  @IsIn(['national_id', 'passport', 'work_permit'])
  document_type?: string;

  @ApiPropertyOptional({ maxLength: 60 })
  @IsOptional()
  @IsString()
  @Length(1, 60)
  document_number?: string;

  @ApiPropertyOptional({ format: 'date' })
  @IsOptional()
  @Matches(ISO_DATE)
  expires_on?: string;

  @ApiPropertyOptional({ enum: ['clear', 'not_clear', 'pending'] })
  @IsOptional()
  @IsIn(['clear', 'not_clear', 'pending'])
  check_outcome?: string;

  @ApiPropertyOptional({ format: 'date' })
  @IsOptional()
  @Matches(ISO_DATE)
  checked_on?: string;

  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @IsString()
  @Length(1, 200)
  title?: string;

  @ApiPropertyOptional({ format: 'date' })
  @IsOptional()
  @Matches(ISO_DATE)
  awarded_on?: string;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @Length(1, 500)
  accommodation?: string;

  @ApiPropertyOptional({ format: 'date' })
  @IsOptional()
  @Matches(ISO_DATE)
  review_on?: string;

  @ApiPropertyOptional({ enum: ['commendation', 'warning', 'grievance'] })
  @IsOptional()
  @IsIn(['commendation', 'warning', 'grievance'])
  record_kind?: string;

  @ApiPropertyOptional({ format: 'date' })
  @IsOptional()
  @Matches(ISO_DATE)
  occurred_on?: string;

  @ApiPropertyOptional({ enum: ['below', 'meets', 'exceeds'] })
  @IsOptional()
  @IsIn(['below', 'meets', 'exceeds'])
  rating?: string;

  @ApiPropertyOptional({ format: 'date' })
  @IsOptional()
  @Matches(ISO_DATE)
  reviewed_on?: string;

  @ApiPropertyOptional({ description: 'ISO 4217 code', example: 'KES' })
  @IsOptional()
  @Matches(/^[A-Z]{3}$/)
  currency?: string;

  @ApiPropertyOptional({ description: 'Whole minor currency units' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(Number.MAX_SAFE_INTEGER)
  pay_amount_minor?: number;

  @ApiPropertyOptional({ enum: ['month', 'week', 'day', 'hour'] })
  @IsOptional()
  @IsIn(['month', 'week', 'day', 'hour'])
  pay_period?: string;

  @ApiPropertyOptional({ maxLength: 120 })
  @IsOptional()
  @IsString()
  @Length(1, 120)
  bank_name?: string;

  @ApiPropertyOptional({ maxLength: 40 })
  @IsOptional()
  @IsString()
  @Length(1, 40)
  account_number?: string;

  @ApiPropertyOptional({ maxLength: 40 })
  @IsOptional()
  @IsString()
  @Length(1, 40)
  tax_number?: string;
}

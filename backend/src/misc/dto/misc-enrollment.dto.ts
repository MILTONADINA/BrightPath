import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsDateString,
  IsEnum,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

// The enrollments module's distinct DTO is qualified so Swagger cannot replace
// this legacy student/from/to-class contract with newClassSectionId fields.
export class TransferEnrollmentDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  from_class_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  to_class_id!: string;

  @ApiProperty({ description: 'Reason the old placement is closed' })
  @IsString()
  @MaxLength(500)
  exit_reason!: string;

  @ApiPropertyOptional({ description: 'Transfer date', example: '2026-04-10' })
  @IsOptional()
  @IsDateString()
  transfer_date?: string;
}

export class RepeatEnrollmentDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  class_id!: string;

  @ApiProperty({ description: 'Reason for repeating' })
  @IsString()
  @MaxLength(500)
  exit_reason!: string;
}

export class ExitEnrollmentDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  class_id!: string;

  @ApiProperty({ description: 'Reason for exit / graduation' })
  @IsString()
  @MaxLength(500)
  exit_reason!: string;

  @ApiPropertyOptional({ description: 'Exit date', example: '2026-11-30' })
  @IsOptional()
  @IsDateString()
  exit_date?: string;
}

const BATCH_TYPES = [
  'enrollment',
  'promotion',
  'transfer',
  'withdrawal',
] as const;

export class CreateBatchOperationDto {
  @ApiProperty({ enum: BATCH_TYPES })
  @IsEnum(BATCH_TYPES)
  type!: (typeof BATCH_TYPES)[number];

  @ApiProperty({
    description: 'Records the batch operation will process',
    type: [Object],
    maxItems: 1000,
  })
  @IsArray()
  @ArrayMaxSize(1000)
  records!: Array<Record<string, unknown>>;
}

export class BatchOperationsQueryDto {
  @ApiPropertyOptional({ enum: BATCH_TYPES })
  @IsOptional()
  @IsEnum(BATCH_TYPES)
  type?: (typeof BATCH_TYPES)[number];

  @ApiPropertyOptional({
    enum: ['pending', 'processing', 'completed', 'failed', 'cancelled'],
  })
  @IsOptional()
  @IsString()
  status?: string;
}

// Qualified so Swagger preserves this metadata-capable class_id payload instead
// of collapsing it into the class-section enrollment request.
export class MiscCreateEnrollmentDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  class_id!: string;

  @ApiPropertyOptional({ example: '2026-01-15T00:00:00Z' })
  @IsOptional()
  @IsDateString()
  enrolled_at?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsUUID,
  IsDateString,
  IsOptional,
  IsEnum,
  ValidateBy,
  ValidationOptions,
} from 'class-validator';

function IsReasonableDate(validationOptions?: ValidationOptions) {
  return ValidateBy(
    {
      name: 'isReasonableDate',
      validator: {
        validate(value: unknown) {
          if (typeof value !== 'string') return false;
          const date = new Date(value);
          if (isNaN(date.getTime())) return false;
          const now = new Date();
          const maxFuture = new Date(
            now.getFullYear(),
            now.getMonth(),
            now.getDate() + 1,
          );
          const minPast = new Date(
            now.getFullYear() - 2,
            now.getMonth(),
            now.getDate(),
          );
          return date <= maxFuture && date >= minPast;
        },
        defaultMessage() {
          return 'Date must be within the last 2 years and not in the future';
        },
      },
    },
    validationOptions,
  );
}

export class CreateAttendanceRecordDto {
  @ApiProperty({ description: 'Class ID', format: 'uuid' })
  @IsUUID()
  class_id!: string;

  @ApiProperty({
    description: 'Date of attendance (must be within last 2 years, not future)',
    example: '2026-03-20',
  })
  @IsDateString()
  @IsReasonableDate()
  date!: string;

  @ApiPropertyOptional({ description: 'Academic term ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  term_id?: string;

  @ApiPropertyOptional({
    description: 'Session type',
    enum: ['morning', 'afternoon', 'full_day', 'lesson'],
  })
  @IsOptional()
  @IsEnum(['morning', 'afternoon', 'full_day', 'lesson'])
  session_type?: string;

  @ApiPropertyOptional({
    description: 'Subject ID (if lesson-level attendance)',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  subject_id?: string;

  @ApiPropertyOptional({ description: 'Notes or comments' })
  @IsOptional()
  @IsString()
  notes?: string;
}

import {
  IsString,
  IsOptional,
  IsUUID,
  IsDateString,
  IsEmail,
  IsIn,
  MaxLength,
  Matches,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { STUDENT_STATUSES } from './update-student-status.dto';

/**
 * Single imported student record that references an already-created profile.
 * Used by the CSV student-import flow (distinct from the array bulk-import).
 */
export class ImportStudentRecordDto {
  @ApiProperty({ description: 'Existing profile identifier', format: 'uuid' })
  @IsUUID()
  profile_id!: string;

  @ApiProperty({ description: 'Admission number' })
  @IsString()
  @Matches(/\S/, { message: 'admission_number must not be blank' })
  @MaxLength(100)
  admission_number!: string;

  @ApiPropertyOptional({ description: 'Admission date (ISO 8601)' })
  @IsDateString()
  @IsOptional()
  admission_date?: string;

  @ApiProperty({ description: 'Student status', enum: STUDENT_STATUSES })
  @IsString()
  @MaxLength(50)
  @IsIn(STUDENT_STATUSES)
  status!: string;

  @ApiPropertyOptional({ description: 'Guardian full name' })
  @IsString()
  @IsOptional()
  @MaxLength(255)
  guardian_name?: string;

  @ApiPropertyOptional({ description: 'Guardian phone' })
  @IsString()
  @IsOptional()
  @MaxLength(20)
  guardian_phone?: string;

  @ApiPropertyOptional({ description: 'Guardian email' })
  @IsEmail()
  @IsOptional()
  guardian_email?: string;

  @ApiPropertyOptional({ description: 'Guardian relationship' })
  @IsString()
  @IsOptional()
  @MaxLength(100)
  guardian_relationship?: string;

  @ApiPropertyOptional({ description: 'Medical info notes' })
  @IsString()
  @IsOptional()
  medical_info?: string;
}

export class AssignStudentClassDto {
  @ApiProperty({ description: 'Class identifier', format: 'uuid' })
  @IsUUID()
  class_id!: string;
}

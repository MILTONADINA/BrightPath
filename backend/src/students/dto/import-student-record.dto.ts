import { CanonicalUuid } from '../../common/validation/canonical-uuid';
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
import { IsFamilyLabel } from '../../common/ux/family-label.decorator';

/**
 * Single imported student record that references an already-created profile.
 * Used by the CSV student-import flow (distinct from the array bulk-import).
 */
export class ImportStudentRecordDto {
  @ApiProperty({ description: 'Existing profile identifier', format: 'uuid' })
  @CanonicalUuid()
  @IsUUID()
  profile_id!: string;

  @ApiProperty({ description: 'Admission number' })
  @IsString()
  @Matches(/\S/, { message: 'admission_number must not be blank' })
  @MaxLength(100)
  admission_number!: string;

  @ApiProperty({ description: 'Authoritative date of birth (ISO 8601)' })
  @IsDateString()
  date_of_birth!: string;

  @ApiProperty({
    description: 'Authoritative gender',
    enum: ['male', 'female', 'other', 'prefer_not_to_say'],
  })
  @IsString()
  @IsIn(['male', 'female', 'other', 'prefer_not_to_say'])
  gender!: string;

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
  @IsFamilyLabel()
  guardian_relationship?: string;

  @ApiPropertyOptional({
    description:
      'Existing guardian to link (same school). Needed to reuse a guardian whose phone or email matches; otherwise 409.',
    format: 'uuid',
  })
  @CanonicalUuid()
  @IsUUID()
  @IsOptional()
  guardian_id?: string;

  @ApiPropertyOptional({
    description: 'Medical conditions imported into the encrypted record',
  })
  @IsString()
  @IsOptional()
  @MaxLength(4000)
  medical_info?: string;
}

export class AssignStudentClassDto {
  @ApiProperty({ description: 'Class identifier', format: 'uuid' })
  @CanonicalUuid()
  @IsUUID()
  class_id!: string;
}

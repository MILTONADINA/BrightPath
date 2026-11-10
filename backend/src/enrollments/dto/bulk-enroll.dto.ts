import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsUUID,
  IsString,
  IsOptional,
  IsIn,
  IsDateString,
  IsNotEmpty,
  Matches,
  MaxLength,
  ValidateIf,
  ValidateNested,
  ArrayMinSize,
  ArrayMaxSize,
} from 'class-validator';

class BulkEnrollmentItemDto {
  @ApiProperty({ description: 'Student ID' })
  @IsUUID('4')
  student_id!: string;

  @ApiProperty({ description: 'Class section ID' })
  @IsUUID('4')
  class_section_id!: string;

  @ApiProperty({ description: 'Grade level ID' })
  @IsUUID('4')
  grade_level_id!: string;

  @ApiProperty({ description: 'Academic year ID' })
  @IsUUID('4')
  academic_year_id!: string;
}

export class BulkEnrollDto {
  @ApiProperty({
    description: 'List of enrollments to create',
    type: [BulkEnrollmentItemDto],
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => BulkEnrollmentItemDto)
  enrollments!: BulkEnrollmentItemDto[];
}

export class BulkEnrollStudentsDto {
  @ApiProperty({ description: 'List of student IDs to enroll', type: [String] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @IsUUID('4', { each: true })
  studentIds!: string[];

  @ApiProperty({ description: 'Class section ID' })
  @IsUUID('4')
  classSectionId!: string;

  @ApiProperty({ description: 'Grade level ID' })
  @IsUUID('4')
  gradeLevelId!: string;

  @ApiProperty({ description: 'Academic year ID' })
  @IsUUID('4')
  academicYearId!: string;
}

export class PromoteEnrollmentsDto {
  @ApiProperty({ description: 'Source class section ID' })
  @IsUUID('4')
  fromClassSectionId!: string;

  @ApiProperty({ description: 'Target class section ID' })
  @IsUUID('4')
  toClassSectionId!: string;

  @ApiProperty({ description: 'Target grade level ID' })
  @IsUUID('4')
  toGradeLevelId!: string;

  @ApiProperty({ description: 'Academic year ID' })
  @IsUUID('4')
  academicYearId!: string;
}

export class BatchPromoteDto {
  @ApiProperty({
    description: 'List of enrollment IDs to promote',
    type: [String],
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @IsUUID('4', { each: true })
  enrollmentIds!: string[];

  @ApiProperty({ description: 'Target class section ID' })
  @IsUUID('4')
  toClassSectionId!: string;

  @ApiProperty({ description: 'Target grade level ID' })
  @IsUUID('4')
  toGradeLevelId!: string;

  @ApiProperty({ description: 'Academic year ID' })
  @IsUUID('4')
  academicYearId!: string;
}

export class UpdateEnrollmentDto {
  @ApiPropertyOptional({
    description: 'New enrollment status',
    enum: ['enrolled', 'withdrawn', 'completed'],
  })
  @IsOptional()
  @IsString()
  @IsIn(['enrolled', 'withdrawn', 'completed'])
  status?: string;

  // FR-009: a withdrawal (status 'withdrawn') requires the effective day; the
  // field is validated whenever it is sent or the status is withdrawn.
  @ApiPropertyOptional({
    description:
      'Withdrawal effective date (YYYY-MM-DD, tenant-local; a dated instant is reduced to its tenant-local day). Required when status is withdrawn; there is no server default. Must not be after today.',
  })
  @ValidateIf(
    (o: UpdateEnrollmentDto) =>
      o.status === 'withdrawn' || o.withdrawal_date !== undefined,
  )
  @IsDateString()
  withdrawal_date?: string;

  // FR-009: a withdrawal (status 'withdrawn') requires its reason; there is no
  // default reason. The reason is validated whenever it is sent or the status
  // is withdrawn.
  @ApiPropertyOptional({ description: 'Reason for withdrawal' })
  @ValidateIf(
    (o: UpdateEnrollmentDto) =>
      o.status === 'withdrawn' || o.withdrawal_reason !== undefined,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  @Matches(/\S/, { message: 'withdrawal_reason must not be blank' })
  withdrawal_reason?: string;

  // FR-009: the intent id is required with a withdrawal and is audited with it.
  @ApiPropertyOptional({
    description:
      'Client intent id (UUID v4). Required when status is withdrawn; recorded on the withdrawal audit fact.',
    format: 'uuid',
  })
  @ValidateIf(
    (o: UpdateEnrollmentDto) =>
      o.status === 'withdrawn' || o.intent_id !== undefined,
  )
  @IsUUID('4')
  intent_id?: string;
}

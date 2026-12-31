import { CanonicalUuid } from '../../common/validation/canonical-uuid';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsUUID,
  IsString,
  IsOptional,
  IsDateString,
  IsIn,
  MaxLength,
  ValidateNested,
  ArrayMinSize,
  ArrayMaxSize,
} from 'class-validator';

class BulkEnrollmentItemDto {
  @ApiProperty({ description: 'Student ID' })
  @CanonicalUuid()
  @IsUUID('4')
  student_id!: string;

  @ApiProperty({ description: 'Class section ID' })
  @CanonicalUuid()
  @IsUUID('4')
  class_section_id!: string;

  @ApiProperty({ description: 'Grade level ID' })
  @CanonicalUuid()
  @IsUUID('4')
  grade_level_id!: string;

  @ApiProperty({ description: 'Academic year ID' })
  @CanonicalUuid()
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
  @CanonicalUuid()
  @IsUUID('4', { each: true })
  studentIds!: string[];

  @ApiProperty({ description: 'Class section ID' })
  @CanonicalUuid()
  @IsUUID('4')
  classSectionId!: string;

  @ApiProperty({ description: 'Grade level ID' })
  @CanonicalUuid()
  @IsUUID('4')
  gradeLevelId!: string;

  @ApiProperty({ description: 'Academic year ID' })
  @CanonicalUuid()
  @IsUUID('4')
  academicYearId!: string;
}

export class PromoteEnrollmentsDto {
  @ApiProperty({ description: 'Source class section ID' })
  @CanonicalUuid()
  @IsUUID('4')
  fromClassSectionId!: string;

  @ApiProperty({ description: 'Target class section ID' })
  @CanonicalUuid()
  @IsUUID('4')
  toClassSectionId!: string;

  @ApiProperty({ description: 'Target grade level ID' })
  @CanonicalUuid()
  @IsUUID('4')
  toGradeLevelId!: string;

  @ApiProperty({ description: 'Academic year ID' })
  @CanonicalUuid()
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
  @CanonicalUuid()
  @IsUUID('4', { each: true })
  enrollmentIds!: string[];

  @ApiProperty({ description: 'Target class section ID' })
  @CanonicalUuid()
  @IsUUID('4')
  toClassSectionId!: string;

  @ApiProperty({ description: 'Target grade level ID' })
  @CanonicalUuid()
  @IsUUID('4')
  toGradeLevelId!: string;

  @ApiProperty({ description: 'Academic year ID (the TARGET year)' })
  @CanonicalUuid()
  @IsUUID('4')
  academicYearId!: string;

  @ApiPropertyOptional({
    description:
      "Academic year the promoted enrollments are read from. When omitted it is the target year's immediate predecessor by start date in the same tenant; if that is not unique the batch is refused (400, code ENROLLMENT.PROMOTION.SOURCE_YEAR_REQUIRED) and nothing is written.",
    format: 'uuid',
  })
  @IsOptional()
  @CanonicalUuid()
  @IsUUID('4')
  sourceAcademicYearId?: string;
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

  @ApiPropertyOptional({ description: 'Date of withdrawal' })
  @IsOptional()
  @IsDateString()
  withdrawal_date?: string;

  @ApiPropertyOptional({ description: 'Reason for withdrawal' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  withdrawal_reason?: string;
}

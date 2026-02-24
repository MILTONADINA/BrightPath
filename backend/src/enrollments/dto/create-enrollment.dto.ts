import { IsNotEmpty, IsUUID, IsOptional, IsDateString } from 'class-validator';

export class CreateEnrollmentDto {
  @IsNotEmpty()
  @IsUUID()
  student_id: string;

  @IsNotEmpty()
  @IsUUID()
  class_section_id: string;

  @IsNotEmpty()
  @IsUUID()
  grade_level_id: string;

  @IsNotEmpty()
  @IsUUID()
  academic_year_id: string;

  @IsOptional()
  @IsDateString()
  enrollment_date?: string;
}

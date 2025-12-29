import {
  IsString,
  IsUUID,
  IsNumber,
  IsOptional,
  Min,
  IsInt,
} from 'class-validator';

// DTO aligned with the Prisma schema for `grades` table
export class CreateGradeDto {
  @IsUUID()
  tenant_id: string;

  @IsUUID()
  student_id: string;

  @IsUUID()
  subject_id: string;

  @IsUUID()
  assessment_id: string;

  @IsUUID()
  class_id: string;

  @IsUUID()
  term_id: string;

  @IsNumber()
  @Min(0)
  marks_obtained: number;

  @IsInt()
  @Min(0)
  max_marks: number;

  @IsString()
  @IsOptional()
  letter_grade?: string;

  @IsInt()
  @IsOptional()
  points?: number;

  @IsString()
  @IsOptional()
  remarks?: string;
}

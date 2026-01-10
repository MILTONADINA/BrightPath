import {
  IsString,
  IsOptional,
  IsNumber,
  IsDateString,
  IsUUID,
} from 'class-validator';

export class CreateAssessmentDto {
  @IsUUID()
  @IsOptional() // Optional if derived from token, but usually explicit for backend
  tenant_id: string;

  @IsString()
  name: string;

  @IsString()
  @IsOptional()
  type?: string; // 'cat', 'exam', etc. Default 'exam'

  @IsNumber()
  @IsOptional()
  weight?: number;

  @IsNumber()
  @IsOptional()
  max_marks?: number;

  @IsDateString()
  @IsOptional()
  due_date?: string;

  @IsString()
  @IsOptional()
  status?: string;

  @IsUUID()
  @IsOptional()
  subject_id?: string;

  @IsUUID()
  @IsOptional()
  class_section_id?: string;

  // Keep class_id for backward compat if needed, or remove
  @IsUUID()
  @IsOptional()
  class_id?: string;

  @IsUUID()
  @IsOptional()
  term_id?: string;
}

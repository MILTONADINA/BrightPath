import {
  IsNotEmpty,
  IsString,
  IsNumber,
  IsUUID,
  IsOptional,
} from 'class-validator';

export class CreateFeeStructureDto {
  @IsNotEmpty()
  @IsString()
  name: string;

  @IsNotEmpty()
  @IsString()
  category: string;

  @IsNotEmpty()
  @IsNumber()
  amount: number;

  @IsNotEmpty()
  @IsUUID()
  academic_year_id: string;

  @IsOptional()
  @IsUUID()
  grade_level_id?: string;

  @IsOptional()
  @IsString()
  payment_term?: string;

  @IsOptional()
  @IsString()
  description?: string;
}

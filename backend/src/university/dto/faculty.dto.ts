import {
  IsString,
  IsNotEmpty,
  IsUUID,
  IsOptional,
  MaxLength,
  Matches,
  IsBoolean,
  IsInt,
  Min,
  Max,
} from 'class-validator';

export class CreateFacultyDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  faculty_name: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  @Matches(/^[A-Z0-9]+$/, {
    message: 'Code must contain only uppercase letters and numbers',
  })
  faculty_code: string;

  @IsUUID()
  @IsOptional()
  dean_id?: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsInt()
  @IsOptional()
  @Min(1900)
  @Max(2100)
  established_year?: number;
}

export class UpdateFacultyDto {
  @IsString()
  @IsOptional()
  @MaxLength(255)
  faculty_name?: string;

  @IsString()
  @IsOptional()
  @MaxLength(50)
  @Matches(/^[A-Z0-9]+$/, {
    message: 'Code must contain only uppercase letters and numbers',
  })
  faculty_code?: string;

  @IsUUID()
  @IsOptional()
  dean_id?: string | null;

  @IsString()
  @IsOptional()
  description?: string;

  @IsInt()
  @IsOptional()
  @Min(1900)
  @Max(2100)
  established_year?: number;

  @IsBoolean()
  @IsOptional()
  is_active?: boolean;
}

export class FacultyResponseDto {
  id: string;
  name: string;
  code: string;
  dean_id?: string | null;
  dean?: {
    first_name: string;
    last_name: string;
  } | null;
  description?: string | null;
  established_year?: number | null;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
}

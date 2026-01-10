import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsUUID,
  MaxLength,
  Matches,
  IsBoolean,
} from 'class-validator';

export class CreateDepartmentDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  @Matches(/^[A-Z0-9]+$/, {
    message: 'Code must contain only uppercase letters and numbers',
  })
  code: string;

  @IsUUID()
  @IsNotEmpty()
  faculty_id: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @IsOptional()
  @IsUUID()
  chair_id?: string;
}

export class UpdateDepartmentDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  @Matches(/^[A-Z0-9]+$/, {
    message: 'Code must contain only uppercase letters and numbers',
  })
  code?: string;

  @IsOptional()
  @IsUUID()
  faculty_id?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @IsOptional()
  @IsUUID()
  chair_id?: string | null;

  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}

export class DepartmentResponseDto {
  id: string;
  tenant_id: string;
  faculty_id: string;
  name: string;
  code: string;
  description: string | null;
  chair_id: string | null;
  is_active: boolean;
  created_at: Date | null;
  updated_at: Date | null;
  faculty?: { name: string } | null;
  chair?: { first_name: string; last_name: string } | null;
}

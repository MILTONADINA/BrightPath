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
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateFacultyDto {
  @ApiProperty({
    description: 'Owning organization identifier',
    format: 'uuid',
  })
  @IsUUID()
  @IsNotEmpty()
  organization_id!: string;

  @ApiProperty({ description: 'Faculty name', maxLength: 255 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  faculty_name!: string;

  @ApiProperty({
    description: 'Faculty code (uppercase letters and numbers only)',
    maxLength: 50,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  @Matches(/^[A-Z0-9]+$/, {
    message: 'Code must contain only uppercase letters and numbers',
  })
  faculty_code!: string;

  @ApiPropertyOptional({ description: 'Dean identifier', format: 'uuid' })
  @IsUUID()
  @IsOptional()
  dean_id?: string;

  @ApiPropertyOptional({ description: 'Faculty description', maxLength: 2000 })
  @IsString()
  @IsOptional()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional({
    description: 'Year the faculty was established',
    minimum: 1900,
    maximum: 2100,
  })
  @IsInt()
  @IsOptional()
  @Min(1900)
  @Max(2100)
  established_year?: number;
}

export class UpdateFacultyDto {
  @ApiPropertyOptional({ description: 'Faculty name', maxLength: 255 })
  @IsString()
  @IsOptional()
  @MaxLength(255)
  faculty_name?: string;

  @ApiPropertyOptional({
    description: 'Faculty code (uppercase letters and numbers only)',
    maxLength: 50,
  })
  @IsString()
  @IsOptional()
  @MaxLength(50)
  @Matches(/^[A-Z0-9]+$/, {
    message: 'Code must contain only uppercase letters and numbers',
  })
  faculty_code?: string;

  @ApiPropertyOptional({
    type: String,
    description: 'Dean identifier',
    format: 'uuid',
    nullable: true,
  })
  @IsUUID()
  @IsOptional()
  dean_id?: string | null;

  @ApiPropertyOptional({ description: 'Faculty description', maxLength: 2000 })
  @IsString()
  @IsOptional()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional({
    description: 'Year the faculty was established',
    minimum: 1900,
    maximum: 2100,
  })
  @IsInt()
  @IsOptional()
  @Min(1900)
  @Max(2100)
  established_year?: number;

  @ApiPropertyOptional({ description: 'Whether the faculty is active' })
  @IsBoolean()
  @IsOptional()
  is_active?: boolean;
}

export class FacultyResponseDto {
  @ApiProperty({ description: 'Faculty identifier' })
  id!: string;

  @ApiProperty({ description: 'Faculty name' })
  name!: string;

  @ApiProperty({ description: 'Faculty code' })
  code!: string;

  @ApiPropertyOptional({
    type: String,
    description: 'Dean identifier',
    nullable: true,
  })
  dean_id?: string | null;

  @ApiPropertyOptional({ description: 'Dean details', nullable: true })
  dean?: {
    first_name: string;
    last_name: string;
  } | null;

  @ApiPropertyOptional({
    type: String,
    description: 'Faculty description',
    nullable: true,
  })
  description?: string | null;

  @ApiPropertyOptional({
    description: 'Year the faculty was established',
    nullable: true,
  })
  established_year?: number | null;

  @ApiProperty({ description: 'Whether the faculty is active' })
  is_active!: boolean;

  @ApiProperty({ description: 'Creation timestamp' })
  created_at!: Date;

  @ApiProperty({ description: 'Last update timestamp' })
  updated_at!: Date;
}

import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsUUID,
  MaxLength,
  Matches,
  IsBoolean,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateDepartmentDto {
  @ApiProperty({ description: 'Department name', maxLength: 200 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name!: string;

  @ApiProperty({
    description: 'Department code (uppercase letters and numbers only)',
    maxLength: 20,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  @Matches(/^[A-Z0-9]+$/, {
    message: 'Code must contain only uppercase letters and numbers',
  })
  code!: string;

  @ApiProperty({ description: 'Faculty identifier', format: 'uuid' })
  @IsUUID()
  @IsNotEmpty()
  faculty_id!: string;

  @ApiPropertyOptional({
    type: String,
    description: 'Department description',
    maxLength: 1000,
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @ApiPropertyOptional({
    type: String,
    description: 'Department chair identifier',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  chair_id?: string;
}

export class UpdateDepartmentDto {
  @ApiPropertyOptional({ description: 'Department name', maxLength: 200 })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name?: string;

  @ApiPropertyOptional({
    description: 'Department code (uppercase letters and numbers only)',
    maxLength: 20,
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  @Matches(/^[A-Z0-9]+$/, {
    message: 'Code must contain only uppercase letters and numbers',
  })
  code?: string;

  @ApiPropertyOptional({ description: 'Faculty identifier', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  faculty_id?: string;

  @ApiPropertyOptional({
    type: String,
    description: 'Department description',
    maxLength: 1000,
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @ApiPropertyOptional({
    type: String,
    description: 'Department chair identifier',
    format: 'uuid',
    nullable: true,
  })
  @IsOptional()
  @IsUUID()
  chair_id?: string | null;

  @ApiPropertyOptional({ description: 'Whether the department is active' })
  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}

export class DepartmentResponseDto {
  @ApiProperty({ description: 'Department identifier' })
  id!: string;

  @ApiProperty({ description: 'Tenant identifier' })
  tenant_id!: string;

  @ApiProperty({ description: 'Faculty identifier' })
  faculty_id!: string;

  @ApiProperty({ description: 'Department name' })
  name!: string;

  @ApiProperty({ description: 'Department code' })
  code!: string;

  @ApiPropertyOptional({
    type: String,
    description: 'Department description',
    nullable: true,
  })
  description!: string | null;

  @ApiPropertyOptional({
    type: String,
    description: 'Department chair identifier',
    nullable: true,
  })
  chair_id!: string | null;

  @ApiProperty({ description: 'Whether the department is active' })
  is_active!: boolean;

  @ApiPropertyOptional({ description: 'Creation timestamp', nullable: true })
  created_at!: Date | null;

  @ApiPropertyOptional({ description: 'Last update timestamp', nullable: true })
  updated_at!: Date | null;

  @ApiPropertyOptional({ description: 'Faculty details', nullable: true })
  faculty?: { name: string } | null;

  @ApiPropertyOptional({ description: 'Chair details', nullable: true })
  chair?: { first_name: string; last_name: string } | null;
}

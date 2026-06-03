import {
  IsString,
  IsOptional,
  IsUUID,
  IsBoolean,
  IsNumber,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateDepartmentDto {
  @ApiProperty({ description: 'Department name' })
  @IsString()
  name!: string;

  @ApiPropertyOptional({ description: 'Department code' })
  @IsOptional()
  @IsString()
  code?: string;

  @ApiPropertyOptional({ description: 'Department description' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ description: 'Head of department staff ID' })
  @IsOptional()
  @IsUUID()
  head_of_department_id?: string;

  @ApiPropertyOptional({ description: 'School ID for multi-school tenants' })
  @IsOptional()
  @IsUUID()
  school_id?: string;

  @ApiPropertyOptional({ description: 'Budget allocated to the department' })
  @IsOptional()
  @IsNumber()
  budget_allocated?: number;

  @ApiPropertyOptional({
    description: 'Whether the department is active',
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}

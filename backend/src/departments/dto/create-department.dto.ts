import {
  IsString,
  IsOptional,
  IsUUID,
  IsBoolean,
  IsNumber,
  Min,
  Max,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

// Swagger otherwise replaced this school-department payload with University’s
// required faculty_id schema, so ordinary department clients saw a false field.
export class DepartmentsCreateDepartmentDto {
  @ApiProperty({ description: 'Department name' })
  @IsString()
  @MaxLength(255)
  name!: string;

  @ApiPropertyOptional({ description: 'Department code' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  code?: string;

  @ApiPropertyOptional({ description: 'Department description' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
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
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(1_000_000_000)
  budget_allocated?: number;

  @ApiPropertyOptional({
    description: 'Whether the department is active',
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}

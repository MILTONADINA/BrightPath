import {
  IsArray,
  IsBoolean,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  ValidateNested,
  ArrayMinSize,
  ArrayMaxSize,
  Min,
  Max,
  MaxLength,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Single department in a bulk-create request. Accepts (and ignores) the
 * portal's body-supplied `tenant_id`; tenant comes from the JWT.
 */
export class BulkDepartmentItemDto {
  @ApiProperty({ description: 'Department name', maxLength: 255 })
  @IsString()
  @MaxLength(255)
  name!: string;

  @ApiPropertyOptional({ description: 'Department code', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  code?: string;

  @ApiPropertyOptional({
    description: 'Department description',
    maxLength: 2000,
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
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

  @ApiPropertyOptional({ description: 'Whether the department is active' })
  @IsOptional()
  @IsBoolean()
  is_active?: boolean;

  @ApiPropertyOptional({
    description: 'Tenant id (accepted for compatibility, ignored)',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  tenant_id?: string;
}

/**
 * Body for POST /departments/bulk — used by the department-presets wizard.
 */
export class BulkCreateDepartmentsDto {
  @ApiProperty({
    type: [BulkDepartmentItemDto],
    description: 'Departments (1–100)',
  })
  @IsArray()
  @ArrayMinSize(1)
  // R17-06: cap the array so createBulk's per-item sequential FK-validation
  // round-trips + the unbounded createMany cannot be driven by tens of
  // thousands of items. Matches the @ArrayMaxSize(100) bound used on the other
  // audited bulk DTOs (assets transfers, communications recipients).
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => BulkDepartmentItemDto)
  departments!: BulkDepartmentItemDto[];
}

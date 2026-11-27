import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  ArrayMaxSize,
} from 'class-validator';

const REPORT_TYPES = [
  'finance',
  'academic',
  'attendance',
  'enrollment',
  'custom',
] as const;

// ============ SMS TEMPLATES ============

export class CreateSmsTemplateDto {
  @ApiProperty({ description: 'Template name' })
  @IsString()
  @MaxLength(200)
  name!: string;

  @ApiPropertyOptional({ description: 'Template category' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  category?: string;

  @ApiProperty({ description: 'Template body content' })
  @IsString()
  @MaxLength(2000)
  content!: string;

  @ApiPropertyOptional({
    description: 'Template variables',
    type: [String],
    maxItems: 100,
  })
  @IsOptional()
  @ArrayMaxSize(100)
  @IsArray()
  @IsString({ each: true })
  @ArrayMaxSize(100)
  @MaxLength(255, { each: true })
  variables?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}

export class UpdateSmsTemplateDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  category?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  content?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}

export class SmsTemplatesQueryDto {
  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  category?: string;
}

// ============ REPORT TEMPLATES ============

export class CreateReportTemplateDto {
  @ApiProperty({ description: 'Template name' })
  @IsString()
  @MaxLength(200)
  name!: string;

  @ApiPropertyOptional({ description: 'Template description' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional({
    description: 'Report type',
    enum: REPORT_TYPES,
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  @IsIn(REPORT_TYPES)
  report_type?: string;

  @ApiPropertyOptional({ description: 'Query configuration' })
  @IsOptional()
  @IsObject()
  query_config?: Record<string, unknown>;

  @ApiPropertyOptional({ description: 'Visualization configuration' })
  @IsOptional()
  @IsObject()
  visualization_config?: Record<string, unknown>;

  @ApiPropertyOptional({ description: 'Filters' })
  @IsOptional()
  @IsObject()
  filters?: Record<string, unknown>;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  is_public?: boolean;
}

export class UpdateReportTemplateDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  query_config?: Record<string, unknown>;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  visualization_config?: Record<string, unknown>;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  filters?: Record<string, unknown>;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  is_public?: boolean;
}

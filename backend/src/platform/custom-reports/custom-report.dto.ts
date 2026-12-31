import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { CUSTOM_REPORT_SOURCES } from './custom-report-sources.helper';

export class CreateCustomReportDto {
  @ApiProperty({ format: 'uuid', description: 'The school reported on' })
  @IsUUID()
  tenant_id!: string;

  @ApiProperty({ maxLength: 200 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name!: string;

  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiProperty({ enum: CUSTOM_REPORT_SOURCES })
  @IsIn(CUSTOM_REPORT_SOURCES)
  data_source!: string;

  @ApiProperty({ type: [String], minItems: 1, maxItems: 10 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(10)
  @ArrayUnique()
  @IsString({ each: true })
  columns!: string[];

  @ApiProperty({ format: 'uuid', description: 'Retry key of this create' })
  @IsUUID()
  intent_id!: string;
}

export class CustomReportPageQueryDto {
  @ApiPropertyOptional({ default: 25, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ format: 'uuid', description: 'Keyset cursor' })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}

export class CustomReportDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  tenant_id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  description!: string;

  @ApiProperty({ enum: CUSTOM_REPORT_SOURCES })
  data_source!: string;

  @ApiProperty({ type: [String] })
  columns!: string[];

  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
}

export class CustomReportListDto {
  @ApiProperty({ type: [CustomReportDto] })
  items!: CustomReportDto[];

  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
}

export class CustomReportRunDto {
  @ApiProperty({ type: [String] })
  columns!: string[];

  @ApiProperty({
    type: 'array',
    items: {
      type: 'object',
      additionalProperties: { type: 'string', nullable: true },
    },
  })
  rows!: Record<string, string | null>[];

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
}

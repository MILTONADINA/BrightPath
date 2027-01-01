import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
} from 'class-validator';
import { DATASETS, REPORT_FIELDS, STATUS_FILTERS } from './catalogue';

const FIELD_KEYS = REPORT_FIELDS.map((f) => f.key);

export class SaveCustomReportDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ minLength: 1, maxLength: 120 })
  @IsString()
  @Length(1, 120)
  name!: string;

  @ApiProperty({ enum: DATASETS })
  @IsIn(DATASETS)
  dataset!: (typeof DATASETS)[number];

  @ApiProperty({ enum: FIELD_KEYS, isArray: true, maxItems: 12 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(12)
  @ArrayUnique()
  @IsIn(FIELD_KEYS, { each: true })
  fields!: string[];

  @ApiPropertyOptional({ enum: STATUS_FILTERS })
  @IsOptional()
  @IsIn(STATUS_FILTERS)
  status_filter?: (typeof STATUS_FILTERS)[number];
}

export class CustomReportPageQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}

export class CustomReportFieldViewDto {
  @ApiProperty() key!: string;
  @ApiProperty({ enum: DATASETS }) dataset!: string;
  @ApiProperty() label!: string;
}

export class CustomReportFieldPageDto {
  @ApiProperty({ enum: ['BOUNDED'] }) pagination!: 'BOUNDED';
  @ApiProperty({ type: [CustomReportFieldViewDto], maxItems: 12 })
  @Type(() => CustomReportFieldViewDto)
  items!: CustomReportFieldViewDto[];
}

export class CustomReportViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() name!: string;
  @ApiProperty({ enum: DATASETS }) dataset!: string;
  @ApiProperty({ type: [String], maxItems: 12 }) fields!: string[];
  @ApiProperty({ type: String, nullable: true }) status_filter!: string | null;
}

export class CustomReportPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [CustomReportViewDto], maxItems: 100 })
  @Type(() => CustomReportViewDto)
  items!: CustomReportViewDto[];
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
}

export class CustomReportRowDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ type: [String], maxItems: 12 }) values!: string[];
}

export class CustomReportRunDto {
  @ApiProperty({ type: [String], maxItems: 12 }) columns!: string[];
  @ApiProperty({ type: [CustomReportRowDto], maxItems: 100 })
  @Type(() => CustomReportRowDto)
  rows!: CustomReportRowDto[];
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
}

import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  Validate,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { BulkImportMappingConstraint } from './bulk-import-mapping.validator';

export class BulkImportRequestDto {
  @ApiProperty({ enum: ['students', 'staff'] })
  @IsIn(['students', 'staff'])
  entityType!: 'students' | 'staff';

  @ApiProperty({
    description: 'Mapped spreadsheet rows; source line is array index + 2',
    type: 'array',
    items: { type: 'object', additionalProperties: true },
    minItems: 1,
    maxItems: 500,
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(500)
  @IsObject({ each: true })
  rows!: Record<string, unknown>[];

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organizationId!: string;

  @ApiPropertyOptional({
    description: 'Mapped target field to source-column relationship',
    type: 'object',
    additionalProperties: { type: 'string' },
  })
  @IsOptional()
  @IsObject()
  @Validate(BulkImportMappingConstraint)
  mapping?: Record<string, string>;
}

export class CreateBulkImportJobDto extends BulkImportRequestDto {
  @ApiProperty({
    description: 'Stable upload intent key; reused requests replay one job',
    minLength: 8,
    maxLength: 200,
  })
  @IsString()
  @Matches(/^[A-Za-z0-9._:-]{8,200}$/)
  idempotencyKey!: string;

  @ApiPropertyOptional({ maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  fileName?: string;
}

export class BulkImportJobParamsDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  jobId!: string;
}

export class BulkImportErrorsQueryDto {
  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @Min(1)
  page = 1;

  @ApiPropertyOptional({ default: 50, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @Min(1)
  @Max(100)
  limit = 50;
}

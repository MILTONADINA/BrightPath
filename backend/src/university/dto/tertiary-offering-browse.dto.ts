import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

const CATALOGUE_KEY = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

/**
 * FR-022 / BP-TERTIARY-OFFERING-BROWSE-001: browse the published offerings of
 * one learner's exact programme, period and school. Read-only and advisory.
 */
export class BrowseOfferingsQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ format: 'uuid', description: 'Learner browsing' })
  @IsUUID()
  student_id!: string;

  @ApiProperty({ maxLength: 64 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  @Matches(CATALOGUE_KEY)
  programme_key!: string;

  @ApiProperty({ maxLength: 64 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  @Matches(CATALOGUE_KEY)
  period_key!: string;

  @ApiPropertyOptional({
    type: [String],
    description:
      'Policy-selected categories to filter by (comma separated); only categories in the programme policy are accepted',
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.split(',').filter(Boolean) : value,
  )
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(64, { each: true })
  categories?: string[];

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    description:
      'Opaque cursor from a previous page; a changed query restarts explicitly',
  })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  cursor?: string;
}

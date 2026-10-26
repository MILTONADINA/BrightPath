import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsDateString,
  IsInt,
  IsUUID,
  IsIn,
  MaxLength,
  IsNotEmpty,
  ValidateIf,
  Min,
  Max,
} from 'class-validator';
import {
  LibraryIntentDto,
  LIBRARY_COPY_CONDITIONS,
} from './library-intent.dto';
import {
  IsRealIsoDatePart,
  MAX_ISO_DATE_TIME_LENGTH,
} from './library-calendar-day.validator';

export class RegisterLibraryCopyDto extends LibraryIntentDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  organization_id?: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  title_id!: string;

  @ApiProperty({
    description: 'Unique within the school; stored upper-case',
    maxLength: 64,
    example: 'C-001',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  copy_identifier!: string;

  @ApiPropertyOptional({ enum: LIBRARY_COPY_CONDITIONS })
  @IsOptional()
  @IsIn(LIBRARY_COPY_CONDITIONS)
  condition?: (typeof LIBRARY_COPY_CONDITIONS)[number];

  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  shelf_location?: string;
}

export class RetireLibraryCopyDto extends LibraryIntentDto {
  @ApiProperty({
    type: 'integer',
    description: 'The copy custody version this retirement saw',
    minimum: 1,
    maximum: 2147483647,
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  expected_version!: number;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;
}

export class RegisterLibraryLicenceDto extends LibraryIntentDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  organization_id?: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  title_id!: string;

  @ApiProperty({
    description: 'Provider entitlement reference',
    maxLength: 200,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  entitlement_ref!: string;

  @ApiProperty({ type: 'integer', minimum: 1, maximum: 100000 })
  @IsInt()
  @Min(1)
  @Max(100000)
  concurrency_limit!: number;

  @ApiProperty({ format: 'date-time', maxLength: MAX_ISO_DATE_TIME_LENGTH })
  @IsDateString()
  @IsRealIsoDatePart()
  expires_at!: string;
}

export class ChangeLibraryLicenceDto extends LibraryIntentDto {
  @ApiProperty({
    type: 'integer',
    description: 'The licence version this change saw',
    minimum: 1,
    maximum: 2147483647,
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  expected_version!: number;

  @ApiPropertyOptional({ maxLength: 200 })
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  entitlement_ref?: string;

  @ApiPropertyOptional({ type: 'integer', minimum: 1, maximum: 100000 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100000)
  concurrency_limit?: number;

  @ApiPropertyOptional({
    format: 'date-time',
    maxLength: MAX_ISO_DATE_TIME_LENGTH,
  })
  @IsOptional()
  @IsDateString()
  @IsRealIsoDatePart()
  expires_at?: string;
}

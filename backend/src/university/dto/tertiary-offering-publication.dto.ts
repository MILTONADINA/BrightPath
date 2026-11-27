import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsInt,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

const CATALOGUE_KEY = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

export class OfferingCapacityDto {
  @ApiProperty({ minimum: 0, maximum: 100000 })
  @IsInt()
  @Min(0)
  @Max(100000)
  physical!: number;

  @ApiProperty({ minimum: 0, maximum: 100000 })
  @IsInt()
  @Min(0)
  @Max(100000)
  instructional!: number;

  @ApiProperty({ minimum: 0, maximum: 100000 })
  @IsInt()
  @Min(0)
  @Max(100000)
  safety!: number;

  @ApiPropertyOptional({
    minimum: 0,
    maximum: 100000,
    description:
      'Approved seats added on top of instructional capacity; never above physical or safety capacity',
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100000)
  approved_override?: number;
}

/**
 * FR-016 / BP-BLUEPRINT-0510-001: publish the exact catalogue, programme and
 * period offering of one existing offering row in the leaf school.
 */
export class PublishOfferingDto {
  @ApiProperty({ description: 'Idempotency key for this publication' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  intent_id!: string;

  @ApiProperty({ format: 'uuid', description: 'Leaf school of the offering' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ format: 'uuid', description: 'Existing offering to publish' })
  @IsUUID()
  offering_id!: string;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 1,
    description: 'Catalogue publication version read',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  catalogue_publication_version!: number;

  @ApiProperty({ maxLength: 64 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  @Matches(CATALOGUE_KEY)
  programme_key!: string;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 1,
    description: 'Programme version read',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  programme_version!: number;

  @ApiProperty({ maxLength: 64 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  @Matches(CATALOGUE_KEY)
  period_key!: string;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 1,
    description: 'Academic period version read',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  period_version!: number;

  @ApiProperty({
    maxLength: 64,
    description: 'Admitted delivery provider code',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  delivery_provider!: string;

  @ApiProperty({
    maxLength: 64,
    description: 'Policy-selected browse category; no category is assumed',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  category!: string;

  @ApiProperty({ type: OfferingCapacityDto })
  @ValidateNested()
  @Type(() => OfferingCapacityDto)
  capacity!: OfferingCapacityDto;

  @ApiProperty({
    type: [String],
    format: 'uuid',
    description:
      'Assigned lecturers (staff ids); empty when the coordinator assigns none',
  })
  @IsArray()
  @ArrayMaxSize(20)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  lecturer_ids!: string[];

  @ApiPropertyOptional({
    format: 'date-time',
    description:
      'Published meeting slot start; both slot bounds or neither. Absent means the timetable is unknown, never assumed free',
  })
  @IsOptional()
  @IsISO8601({ strict: true })
  slot_starts_at?: string;

  @ApiPropertyOptional({ format: 'date-time' })
  @IsOptional()
  @IsISO8601({ strict: true })
  slot_ends_at?: string;
}

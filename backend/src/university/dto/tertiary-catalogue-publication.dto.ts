import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsNotEmpty,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

const CATALOGUE_KEY = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

export enum CatalogueManifestKind {
  COURSE = 'course',
  PROGRAMME = 'programme',
}

export class CatalogueManifestItemDto {
  @ApiProperty({ enum: CatalogueManifestKind })
  @IsEnum(CatalogueManifestKind)
  kind!: CatalogueManifestKind;

  @ApiProperty({ maxLength: 64, example: 'MTH101' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  @Matches(CATALOGUE_KEY)
  id!: string;

  @ApiProperty({
    description: 'Review decision recorded for this item in the closure',
  })
  @IsBoolean()
  reviewed!: boolean;

  @ApiProperty({
    type: [String],
    description:
      'Course or programme keys this item depends on, all in the manifest',
  })
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  @MaxLength(64, { each: true })
  depends_on!: string[];
}

/**
 * FR-021 / BP-TERTIARY-CATALOGUE-PUBLICATION-001: publish one reviewed,
 * dependency-closed manifest of same-leaf catalogue items. The whole manifest
 * is refused on any failure; nothing is partially published.
 */
export class PublishCatalogueClosureDto {
  @ApiProperty({ description: 'Idempotency key for this publication' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  intent_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Leaf school publishing the closure',
  })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ type: [CatalogueManifestItemDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => CatalogueManifestItemDto)
  items!: CatalogueManifestItemDto[];
}

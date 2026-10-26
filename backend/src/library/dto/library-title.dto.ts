import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsInt,
  IsUUID,
  Matches,
  MaxLength,
  IsNotEmpty,
  ValidateIf,
  Min,
  Max,
} from 'class-validator';
import { LibraryIntentDto, LANGUAGE_TAG } from './library-intent.dto';

export abstract class LibraryTitleFieldsDto extends LibraryIntentDto {
  @ApiPropertyOptional({ maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  author?: string;

  @ApiPropertyOptional({ maxLength: 20 })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  isbn?: string;

  @ApiPropertyOptional({ maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  publisher?: string;

  @ApiPropertyOptional({ type: 'integer', minimum: 1000, maximum: 2100 })
  @IsOptional()
  @IsInt()
  @Min(1000)
  @Max(2100)
  publication_year?: number;

  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  edition?: string;

  @ApiPropertyOptional({ maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  subject?: string;

  @ApiPropertyOptional({ maxLength: 10, example: 'en' })
  @IsOptional()
  @IsString()
  @MaxLength(10)
  @Matches(LANGUAGE_TAG)
  language?: string;
}

export class CreateLibraryTitleDto extends LibraryTitleFieldsDto {
  @ApiPropertyOptional({
    description: 'School for the title; defaults to the only school in scope',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  organization_id?: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  title!: string;

  @ApiProperty({ maxLength: 50 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  category!: string;
}

export class ReviseLibraryTitleDto extends LibraryTitleFieldsDto {
  @ApiProperty({
    type: 'integer',
    description: 'The title version this edit was made against',
    minimum: 1,
    maximum: 2147483647,
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  expected_version!: number;

  @ApiPropertyOptional({ maxLength: 500 })
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  title?: string;

  @ApiPropertyOptional({ maxLength: 50 })
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  category?: string;
}

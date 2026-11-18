import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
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

/**
 * US-23.1 / BP-LIBRARY-CATALOGUE-001 (FR-002): bibliographic title fields only.
 * There is no copy-count, availability, licence or loan field here, so a title
 * request cannot express a custody change (whitelist + forbidNonWhitelisted at
 * the global ValidationPipe reject any such key).
 */
export class CreateLibraryTitleDto {
  @ApiProperty({
    description: 'Client intent ID (FR-003); a retry reuses this value',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;
  @ApiPropertyOptional({
    description: 'School (organization) ID',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  organization_id?: string;

  @ApiProperty({ description: 'Title', maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  title!: string;

  @ApiPropertyOptional({ description: 'Author', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  author?: string;

  @ApiPropertyOptional({ description: 'ISBN', maxLength: 20 })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  isbn?: string;

  @ApiPropertyOptional({ description: 'Publisher', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  publisher?: string;

  @ApiPropertyOptional({ description: 'Year of publication', example: 2022 })
  @IsOptional()
  @IsInt()
  @Min(1000)
  @Max(2100)
  publication_year?: number;

  @ApiPropertyOptional({ description: 'Edition', maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  edition?: string;

  @ApiProperty({ description: 'Catalogue category', maxLength: 50 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  category!: string;

  @ApiPropertyOptional({ description: 'Subject', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  subject?: string;

  @ApiPropertyOptional({
    description: 'BCP 47-style language tag',
    maxLength: 10,
    example: 'en',
  })
  @IsOptional()
  @IsString()
  @Matches(/^[a-zA-Z]{2,3}(-[a-zA-Z0-9]{2,8})?$/)
  @MaxLength(10)
  language?: string;
}

export class UpdateLibraryTitleDto {
  @ApiProperty({
    description: 'Client intent ID (FR-003); a retry reuses this value',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;
  @ApiPropertyOptional({ description: 'Title', maxLength: 500 })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  title?: string;

  @ApiPropertyOptional({ description: 'Author', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  author?: string;

  @ApiPropertyOptional({ description: 'ISBN', maxLength: 20 })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  isbn?: string;

  @ApiPropertyOptional({ description: 'Publisher', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  publisher?: string;

  @ApiPropertyOptional({ description: 'Year of publication', example: 2022 })
  @IsOptional()
  @IsInt()
  @Min(1000)
  @Max(2100)
  publication_year?: number;

  @ApiPropertyOptional({ description: 'Edition', maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  edition?: string;

  @ApiPropertyOptional({ description: 'Catalogue category', maxLength: 50 })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  category?: string;

  @ApiPropertyOptional({ description: 'Subject', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  subject?: string;

  @ApiPropertyOptional({ description: 'Language tag', maxLength: 10 })
  @IsOptional()
  @IsString()
  @Matches(/^[a-zA-Z]{2,3}(-[a-zA-Z0-9]{2,8})?$/)
  @MaxLength(10)
  language?: string;

  @ApiPropertyOptional({ description: 'Whether the title is listed' })
  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}

/** One bibliographic title row, as PATCH /library/titles/:id returns it (US-23.1). */
export class LibraryTitleRecordDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty() title!: string;
  @ApiProperty({ type: String, nullable: true }) author!: string | null;
  @ApiProperty({ type: String, nullable: true }) isbn!: string | null;
  @ApiProperty({ type: String, nullable: true }) publisher!: string | null;
  @ApiProperty({ type: Number, nullable: true })
  publication_year!: number | null;
  @ApiProperty({ type: String, nullable: true }) edition!: string | null;
  @ApiProperty() category!: string;
  @ApiProperty({ type: String, nullable: true }) subject!: string | null;
  @ApiProperty() language!: string;
  @ApiProperty() is_active!: boolean;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
  @ApiProperty({ type: String, format: 'date-time' }) updated_at!: string;
}

/** GET /library/titles/:id: the title row plus availability derived from its copies. */
export class LibraryTitleDetailDto extends LibraryTitleRecordDto {
  @ApiProperty() copies_total!: number;
  @ApiProperty() copies_available!: number;
}

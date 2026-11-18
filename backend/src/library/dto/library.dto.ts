import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsDateString,
  IsBoolean,
  IsInt,
  IsUUID,
  IsUrl,
  MaxLength,
  IsNotEmpty,
  Min,
  Max,
} from 'class-validator';
import { IsExactMoney } from '../../common/exact-money.decorator';

// ============ BOOKS ============

export class CreateBookDto {
  // organization_id is a NOT-NULL FK the client must NOT be trusted to supply —
  // the controller stamps it from the caller's tenant (resolveTenantOrganizationId),
  // mirroring the tenant_id pattern. When a value IS supplied the service's
  // assertOrganizationInTenant validates it belongs to the caller's tenant.
  @ApiPropertyOptional({ description: 'Organization ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  organization_id?: string;

  @ApiProperty({
    description: 'Book title',
    example: 'Introduction to Algorithms',
    maxLength: 500,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  title!: string;

  @ApiPropertyOptional({ description: 'Author name', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  author?: string;

  @ApiPropertyOptional({
    description: 'ISBN',
    example: '978-0-262-03384-8',
    maxLength: 20,
  })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  isbn?: string;

  @ApiPropertyOptional({ description: 'Publisher name', maxLength: 255 })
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

  @ApiPropertyOptional({ description: 'Book edition', maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  edition?: string;

  @ApiProperty({
    description: 'Book category',
    example: 'textbook',
    maxLength: 50,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  category!: string;

  @ApiPropertyOptional({ description: 'Subject area', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  subject?: string;

  @ApiPropertyOptional({
    description: 'Language code',
    example: 'en',
    default: 'en',
    maxLength: 10,
  })
  @IsOptional()
  @IsString()
  @MaxLength(10)
  language?: string;

  // FR-008: total_copies / available_copies are retired counters. A title
  // carries no stock; copies are registered through POST /library/copies and
  // availability is derived. forbidNonWhitelisted refuses either field.

  @ApiPropertyOptional({
    description: 'Shelf/location identifier',
    maxLength: 100,
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  shelf_location?: string;

  @ApiPropertyOptional({
    description: 'Physical condition of the book',
    example: 'good',
    maxLength: 50,
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  condition?: string;

  @ApiPropertyOptional({ description: 'Date of purchase' })
  @IsOptional()
  @IsDateString()
  purchase_date?: string;

  @ApiPropertyOptional({
    description: 'Exact decimal purchase price',
    type: String,
  })
  @IsOptional()
  @IsExactMoney({ min: '0', max: '10000000' })
  purchase_price?: string;

  @ApiPropertyOptional({
    description: 'Whether the book is active',
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  is_active?: boolean;

  @ApiPropertyOptional({ description: 'URL to cover image', maxLength: 2048 })
  @IsOptional()
  @IsUrl()
  @MaxLength(2048)
  cover_image_url?: string;

  @ApiPropertyOptional({ description: 'Additional notes', maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}

export class UpdateBookDto {
  @ApiPropertyOptional({ description: 'Book title', maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  title?: string;

  @ApiPropertyOptional({ description: 'Author name', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  author?: string;

  @ApiPropertyOptional({ description: 'ISBN', maxLength: 20 })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  isbn?: string;

  @ApiPropertyOptional({ description: 'Publisher name', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  publisher?: string;

  @ApiPropertyOptional({ description: 'Year of publication' })
  @IsOptional()
  @IsInt()
  @Min(1000)
  @Max(2100)
  publication_year?: number;

  @ApiPropertyOptional({ description: 'Book edition', maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  edition?: string;

  @ApiPropertyOptional({ description: 'Book category', maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  category?: string;

  @ApiPropertyOptional({ description: 'Subject area', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  subject?: string;

  @ApiPropertyOptional({ description: 'Language code', maxLength: 10 })
  @IsOptional()
  @IsString()
  @MaxLength(10)
  language?: string;

  // FR-011: copy counters are custody state and are not accepted on a title
  // edit (forbidNonWhitelisted rejects them with 400).

  @ApiPropertyOptional({
    description: 'Shelf/location identifier',
    maxLength: 100,
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  shelf_location?: string;

  @ApiPropertyOptional({
    description: 'Physical condition of the book',
    maxLength: 50,
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  condition?: string;

  @ApiPropertyOptional({ description: 'Date of purchase' })
  @IsOptional()
  @IsDateString()
  purchase_date?: string;

  @ApiPropertyOptional({
    description: 'Exact decimal purchase price',
    type: String,
  })
  @IsOptional()
  @IsExactMoney({ min: '0', max: '10000000' })
  purchase_price?: string;

  @ApiPropertyOptional({ description: 'Whether the book is active' })
  @IsOptional()
  @IsBoolean()
  is_active?: boolean;

  @ApiPropertyOptional({ description: 'URL to cover image', maxLength: 2048 })
  @IsOptional()
  @IsUrl()
  @MaxLength(2048)
  cover_image_url?: string;

  @ApiPropertyOptional({ description: 'Additional notes', maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}

// FR-021: the legacy borrow body is retired with POST /library/borrow.

// ============ RESERVATIONS ============

export class CreateReservationDto {
  @ApiProperty({ description: 'Book ID to reserve', format: 'uuid' })
  @IsUUID()
  bookId!: string;

  @ApiProperty({
    description: 'Student ID making the reservation',
    format: 'uuid',
  })
  @IsUUID()
  studentId!: string;
}
// FR-021: fines are paid through the finance ledger and waived only by an
// appeal decision; the legacy waive body is removed.

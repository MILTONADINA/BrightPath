import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsString,
  IsOptional,
  IsBoolean,
  IsInt,
  IsUUID,
  IsEnum,
  IsUrl,
  MaxLength,
  IsNotEmpty,
  ValidateIf,
  Min,
  Max,
} from 'class-validator';
import {
  ISO_DATE_OR_DATE_TIME,
  IsRealIsoDatePart,
  MAX_ISO_DATE_TIME_LENGTH,
} from './library-calendar-day.validator';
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

  @ApiPropertyOptional({
    type: 'integer',
    description: 'Year of publication',
    example: 2022,
    minimum: 1000,
    maximum: 2100,
  })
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

  @ApiPropertyOptional({
    type: 'integer',
    description: 'Total number of copies',
    default: 1,
    minimum: 0,
    maximum: 1_000_000,
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1_000_000) // R71: cap under int4 (2.1B) — else Postgres 22003 → 500
  total_copies?: number;

  @ApiPropertyOptional({
    type: 'integer',
    description: 'Number of available copies',
    default: 1,
    minimum: 0,
    maximum: 1_000_000,
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1_000_000) // R71: cap under int4 — else Postgres 22003 → 500
  available_copies?: number;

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

  @ApiPropertyOptional({
    description: 'Date of purchase: ISO 8601 date or date-time',
    example: '2026-04-15',
    pattern: ISO_DATE_OR_DATE_TIME.source,
    maxLength: MAX_ISO_DATE_TIME_LENGTH,
  })
  @IsOptional()
  @IsDateString()
  @IsRealIsoDatePart()
  purchase_date?: string;

  @ApiPropertyOptional({
    description: 'Exact decimal purchase price',
    type: String,
    pattern: '^(?:0|[1-9]\\d*)(?:\\.\\d{1,2})?$',
    maxLength: 11,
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
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @IsNotEmpty()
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

  @ApiPropertyOptional({
    type: 'integer',
    description: 'Year of publication',
    minimum: 1000,
    maximum: 2100,
  })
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
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @IsNotEmpty()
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

  @ApiPropertyOptional({
    type: 'integer',
    description: 'Total number of copies',
    minimum: 0,
    maximum: 1_000_000,
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1_000_000) // R71: cap under int4 (2.1B) — else Postgres 22003 → 500
  total_copies?: number;

  @ApiPropertyOptional({
    type: 'integer',
    description: 'Number of available copies',
    minimum: 0,
    maximum: 1_000_000,
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1_000_000) // R71: cap under int4 — else Postgres 22003 → 500
  available_copies?: number;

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

  @ApiPropertyOptional({
    description: 'Date of purchase: ISO 8601 date or date-time',
    example: '2026-04-15',
    pattern: ISO_DATE_OR_DATE_TIME.source,
    maxLength: MAX_ISO_DATE_TIME_LENGTH,
  })
  @IsOptional()
  @IsDateString()
  @IsRealIsoDatePart()
  purchase_date?: string;

  @ApiPropertyOptional({
    description: 'Exact decimal purchase price',
    type: String,
    pattern: '^(?:0|[1-9]\\d*)(?:\\.\\d{1,2})?$',
    maxLength: 11,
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

// ============ BORROWINGS ============

export class BorrowBookDto {
  @ApiProperty({ description: 'Book ID', format: 'uuid' })
  @IsUUID()
  bookId!: string;

  @ApiProperty({ description: 'Borrower user ID', format: 'uuid' })
  @IsUUID()
  borrowerId!: string;

  @ApiProperty({ description: 'Borrower type', enum: ['student', 'staff'] })
  @IsEnum(['student', 'staff'])
  borrowerType!: 'student' | 'staff';

  @ApiProperty({
    description: 'Due date for return: ISO 8601 date or date-time',
    example: '2026-04-15',
    pattern: ISO_DATE_OR_DATE_TIME.source,
    maxLength: MAX_ISO_DATE_TIME_LENGTH,
  })
  @IsDateString()
  @IsRealIsoDatePart()
  dueDate!: string;
}

// BPA-LIBRARY (feature 23) DTOs are split by concern; this barrel keeps the
// export surface of the former single file unchanged.
export {
  LIBRARY_COPY_CONDITIONS,
  LIBRARY_LOSS_KINDS,
  LIBRARY_BORROWER_TYPES,
} from './library-intent.dto';
export {
  CreateLibraryTitleDto,
  ReviseLibraryTitleDto,
} from './library-title.dto';
export {
  RegisterLibraryCopyDto,
  RetireLibraryCopyDto,
  RegisterLibraryLicenceDto,
  ChangeLibraryLicenceDto,
} from './library-copy.dto';
export {
  CreateReservationDto,
  CancelReservationQueryDto,
  CommitLibraryLoanDto,
  RecordLibraryReturnDto,
  RecordLibraryLossDto,
  ReviewLibraryLossDto,
} from './library-circulation.dto';
export {
  AssessLibraryFineDto,
  FileLibraryFineAppealDto,
  DecideLibraryFineAppealDto,
} from './library-fine.dto';
export {
  ListLibraryTitlesQueryDto,
  ListLibraryReservationsQueryDto,
} from './library-cursor-query.dto';

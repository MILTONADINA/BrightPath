import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsString,
  IsOptional,
  IsDateString,
  IsBoolean,
  IsInt,
  IsUUID,
  IsEnum,
  IsIn,
  IsUrl,
  Matches,
  MaxLength,
  IsNotEmpty,
  Min,
  Max,
} from 'class-validator';
import { IsExactMoney } from '../../common/exact-money.decorator';
import { IsCanonicalCurrencyCode } from '../../common/canonical-currency.decorator';
import {
  LIBRARY_TARGET_KINDS,
  type LibraryTargetKind,
} from '../../common/graph-library-policy-helper';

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

  @ApiPropertyOptional({ description: 'Total number of copies', default: 1 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1_000_000) // R71: cap under int4 (2.1B) — else Postgres 22003 → 500
  total_copies?: number;

  @ApiPropertyOptional({
    description: 'Number of available copies',
    default: 1,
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

  @ApiPropertyOptional({ description: 'Total number of copies' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1_000_000) // R71: cap under int4 (2.1B) — else Postgres 22003 → 500
  total_copies?: number;

  @ApiPropertyOptional({ description: 'Number of available copies' })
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

  @ApiProperty({ description: 'Due date for return', example: '2026-04-15' })
  @IsDateString()
  dueDate!: string;
}

// ============ BPA-LIBRARY (feature 23) ============
//
// Every mutation carries a client-minted `intent_id`; the server derives
// tenant, school and actor from the verified principal, so no scope column is
// accepted from a body (the global pipe whitelists and forbids unknown keys).

export const LIBRARY_COPY_CONDITIONS = [
  'new',
  'good',
  'fair',
  'poor',
  'damaged',
] as const;
export const LIBRARY_LOSS_KINDS = ['LOST', 'DAMAGED'] as const;
export const LIBRARY_BORROWER_TYPES = ['student', 'staff'] as const;

const CALENDAR_DAY = /^\d{4}-\d{2}-\d{2}$/;
const LANGUAGE_TAG = /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/;

abstract class LibraryIntentDto {
  @ApiProperty({
    description:
      'Client-minted idempotency intent; a retry returns the first effect',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;
}

abstract class LibraryTitleFieldsDto extends LibraryIntentDto {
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

  @ApiPropertyOptional({ minimum: 1000, maximum: 2100 })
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
    description: 'The title version this edit was made against',
    minimum: 1,
    maximum: 2147483647,
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  expected_version!: number;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  title?: string;

  @ApiPropertyOptional({ maxLength: 50 })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  category?: string;
}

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

  @ApiProperty({ minimum: 1, maximum: 100000 })
  @IsInt()
  @Min(1)
  @Max(100000)
  concurrency_limit!: number;

  @ApiProperty({ format: 'date-time' })
  @IsDateString()
  expires_at!: string;
}

export class ChangeLibraryLicenceDto extends LibraryIntentDto {
  @ApiProperty({
    description: 'The licence version this change saw',
    minimum: 1,
    maximum: 2147483647,
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  expected_version!: number;

  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  entitlement_ref?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100000 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100000)
  concurrency_limit?: number;

  @ApiPropertyOptional({ format: 'date-time' })
  @IsOptional()
  @IsDateString()
  expires_at?: string;
}

export class CreateReservationDto extends LibraryIntentDto {
  @ApiProperty({ enum: LIBRARY_TARGET_KINDS })
  @IsIn(LIBRARY_TARGET_KINDS)
  target_kind!: LibraryTargetKind;

  @ApiProperty({
    description: 'The copy or licence being claimed',
    format: 'uuid',
  })
  @IsUUID()
  target_id!: string;

  @ApiPropertyOptional({
    description:
      'Borrower for a delegated librarian action; omitted means the verified caller',
    enum: LIBRARY_BORROWER_TYPES,
  })
  @IsOptional()
  @IsIn(LIBRARY_BORROWER_TYPES)
  borrower_type?: (typeof LIBRARY_BORROWER_TYPES)[number];

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  borrower_id?: string;

  @ApiProperty({
    description: 'When the hold ends (school policy; never defaulted)',
    format: 'date-time',
  })
  @IsDateString()
  expires_at!: string;

  @ApiPropertyOptional({
    description: 'Custody version the (possibly offline) claimant saw',
    minimum: 1,
    maximum: 2147483647,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(2147483647)
  expected_version?: number;
}

export class CancelReservationQueryDto extends LibraryIntentDto {}

export class CommitLibraryLoanDto extends LibraryIntentDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  copy_id!: string;

  @ApiProperty({ enum: LIBRARY_BORROWER_TYPES })
  @IsIn(LIBRARY_BORROWER_TYPES)
  borrower_type!: (typeof LIBRARY_BORROWER_TYPES)[number];

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  borrower_id!: string;

  @ApiProperty({
    description: 'School-local calendar day',
    example: '2026-04-15',
  })
  @IsString()
  @Matches(CALENDAR_DAY)
  due_on!: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  reservation_id?: string;

  @ApiPropertyOptional({
    description: 'Custody version the (possibly offline) claimant saw',
    minimum: 1,
    maximum: 2147483647,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(2147483647)
  expected_version?: number;
}

export class RecordLibraryReturnDto extends LibraryIntentDto {
  @ApiPropertyOptional({ enum: LIBRARY_COPY_CONDITIONS })
  @IsOptional()
  @IsIn(LIBRARY_COPY_CONDITIONS)
  condition?: (typeof LIBRARY_COPY_CONDITIONS)[number];

  @ApiPropertyOptional({
    description: 'Disputed condition is recorded as a separate fact',
  })
  @IsOptional()
  @IsBoolean()
  condition_disputed?: boolean;

  @ApiPropertyOptional({ maxLength: 1000 })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  condition_note?: string;
}

export class RecordLibraryLossDto extends LibraryIntentDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  copy_id!: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  loan_id?: string;

  @ApiProperty({ enum: LIBRARY_LOSS_KINDS })
  @IsIn(LIBRARY_LOSS_KINDS)
  kind!: (typeof LIBRARY_LOSS_KINDS)[number];

  @ApiProperty({ maxLength: 2000 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  notes!: string;
}

export class ReviewLibraryLossDto extends LibraryIntentDto {
  @ApiProperty({
    description: 'The loss version this review saw',
    minimum: 1,
    maximum: 2147483647,
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  expected_version!: number;

  @ApiProperty({ enum: ['CONFIRM', 'CORRECT'] })
  @IsIn(['CONFIRM', 'CORRECT'])
  decision!: 'CONFIRM' | 'CORRECT';

  @ApiPropertyOptional({ enum: LIBRARY_LOSS_KINDS })
  @IsOptional()
  @IsIn(LIBRARY_LOSS_KINDS)
  corrected_kind?: (typeof LIBRARY_LOSS_KINDS)[number];

  @ApiProperty({ maxLength: 2000 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  notes!: string;
}

// justified: amount_minor is an exact INTEGER count of minor currency units
// (FR-009, SC-005), never a float.
export class AssessLibraryFineDto extends LibraryIntentDto {
  @ApiProperty({ enum: ['LOAN', 'LOSS'] })
  @IsIn(['LOAN', 'LOSS'])
  source_kind!: 'LOAN' | 'LOSS';

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  source_id!: string;

  @ApiProperty({
    description: 'Exact integer minor units of `currency`',
    minimum: 1,
    maximum: 2000000000,
  })
  @IsInt()
  @Min(1)
  @Max(2_000_000_000)
  amount_minor!: number; // justified: exact integer minor currency units (FR-009), never a float

  @ApiProperty({ example: 'KES' })
  @IsCanonicalCurrencyCode()
  currency!: string;

  @ApiProperty({
    description: 'An approved fine policy version',
    maxLength: 64,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  policy_version!: string;

  @ApiPropertyOptional({ maxLength: 1000 })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reason?: string;
}

export class FileLibraryFineAppealDto extends LibraryIntentDto {
  @ApiProperty({ maxLength: 2000 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  reasoning!: string;
}

export class DecideLibraryFineAppealDto extends LibraryIntentDto {
  @ApiProperty({ enum: ['UPHOLD', 'REVERSE'] })
  @IsIn(['UPHOLD', 'REVERSE'])
  decision!: 'UPHOLD' | 'REVERSE';

  @ApiProperty({ maxLength: 2000 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  reasoning!: string;
}

abstract class LibraryCursorQueryDto {
  @ApiPropertyOptional({
    description: 'Opaque continuation cursor',
    maxLength: 2048,
  })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  cursor?: string;

  @ApiPropertyOptional({
    type: 'integer',
    minimum: 1,
    maximum: 100,
    default: 25,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class ListLibraryTitlesQueryDto extends LibraryCursorQueryDto {
  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional({ maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  category?: string;
}

export class ListLibraryReservationsQueryDto extends LibraryCursorQueryDto {
  @ApiPropertyOptional({
    description: 'Only the holds of this learner',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  studentId?: string;
}

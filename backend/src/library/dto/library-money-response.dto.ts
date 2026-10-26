import { ApiProperty, OmitType } from '@nestjs/swagger';
import { EXACT_MONEY_PATTERN } from './library-response-patterns';

export class LibraryBookResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  tenant_id!: string;

  @ApiProperty({ format: 'uuid' })
  organization_id!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty({ type: String, nullable: true })
  author!: string | null;

  @ApiProperty({ type: String, nullable: true })
  isbn!: string | null;

  @ApiProperty({ type: String, nullable: true })
  publisher!: string | null;

  @ApiProperty({ type: 'integer', nullable: true })
  publication_year!: number | null;

  @ApiProperty({ type: String, nullable: true })
  edition!: string | null;

  @ApiProperty()
  category!: string;

  @ApiProperty({ type: String, nullable: true })
  subject!: string | null;

  @ApiProperty()
  language!: string;

  @ApiProperty({ type: 'integer' })
  total_copies!: number;

  @ApiProperty({ type: 'integer' })
  available_copies!: number;

  @ApiProperty({ type: String, nullable: true })
  shelf_location!: string | null;

  @ApiProperty({ type: String, nullable: true })
  condition!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  purchase_date!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    pattern: EXACT_MONEY_PATTERN,
    description: 'Exact decimal purchase price; never a JSON number',
  })
  purchase_price!: string | null;

  @ApiProperty()
  is_active!: boolean;

  @ApiProperty({ type: String, nullable: true })
  cover_image_url!: string | null;

  @ApiProperty({ type: String, nullable: true })
  notes!: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  updated_at!: string;
}

export class LibraryBorrowingResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  tenant_id!: string;

  @ApiProperty({ format: 'uuid' })
  book_id!: string;

  @ApiProperty({ enum: ['student', 'staff'] })
  borrower_type!: string;

  @ApiProperty({ format: 'uuid' })
  borrower_id!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  borrowed_date!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  due_date!: string;

  @ApiProperty({ type: String, nullable: true })
  returned_date!: string | null;

  @ApiProperty()
  status!: string;

  @ApiProperty({ type: String, nullable: true })
  condition_at_return!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    pattern: EXACT_MONEY_PATTERN,
    description: 'Exact decimal assessed fine; never a JSON number',
  })
  fine_amount!: string | null;

  @ApiProperty()
  fine_paid!: boolean;

  @ApiProperty({ type: String, nullable: true })
  notes!: string | null;

  @ApiProperty({ format: 'uuid' })
  issued_by!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  returned_to!: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  updated_at!: string;

  @ApiProperty({ type: LibraryBookResponseDto, required: false })
  library_books?: LibraryBookResponseDto;
}

/** The resolved borrower of a borrowing list row (tenant and school verified). */
export class LibraryBorrowerIdentityResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: ['student', 'staff'] })
  type!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  identifier!: string;

  @ApiProperty({ type: String, nullable: true })
  email!: string | null;

  @ApiProperty({ type: String, nullable: true })
  phone!: string | null;
}

/** A row of a borrowing list: the borrowing plus its resolved borrower. */
export class LibraryBorrowingListItemResponseDto extends LibraryBorrowingResponseDto {
  @ApiProperty({
    type: LibraryBorrowerIdentityResponseDto,
    nullable: true,
    description: 'Null when the borrower is outside the book school or removed',
  })
  borrower!: LibraryBorrowerIdentityResponseDto | null;
}

export class LibraryReturnResponseDto extends OmitType(
  LibraryBorrowingResponseDto,
  ['fine_amount'] as const,
) {
  @ApiProperty({
    type: String,
    pattern: EXACT_MONEY_PATTERN,
    description: 'Exact fine assessed by this return operation',
  })
  fineAmount!: string;
}

export class LibraryFineResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  tenant_id!: string;

  @ApiProperty({ format: 'uuid' })
  borrowing_id!: string;

  @ApiProperty({ format: 'uuid' })
  student_id!: string;

  @ApiProperty()
  fine_type!: string;

  @ApiProperty({
    type: String,
    pattern: EXACT_MONEY_PATTERN,
    description: 'Exact decimal fine amount; never a JSON number',
  })
  amount!: string;

  @ApiProperty({ type: 'integer', nullable: true })
  days_overdue!: number | null;

  @ApiProperty({ type: String, nullable: true })
  status!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  paid_date!: string | null;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  waived_by!: string | null;

  @ApiProperty({ type: String, nullable: true })
  waived_reason!: string | null;

  @ApiProperty({ type: String, nullable: true })
  notes!: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  updated_at!: string;

  @ApiProperty({ type: LibraryBorrowingResponseDto, required: false })
  library_borrowings?: LibraryBorrowingResponseDto;
}

export class LibraryStatsResponseDto {
  @ApiProperty({ type: 'integer' })
  totalTitles!: number;

  @ApiProperty({ type: 'integer' })
  totalBooks!: number;

  @ApiProperty({ type: 'integer' })
  totalBorrowed!: number;

  @ApiProperty({ type: 'integer' })
  overdueBorrowings!: number;

  @ApiProperty({ type: 'integer' })
  pendingFinesCount!: number;

  @ApiProperty({
    type: String,
    pattern: EXACT_MONEY_PATTERN,
    description: 'Exact total of pending fines; never a JSON number',
  })
  pendingFinesAmount!: string;

  @ApiProperty({ type: 'integer' })
  availableBooks!: number;

  @ApiProperty({ type: 'integer' })
  issuedBooks!: number;

  @ApiProperty({ type: 'integer' })
  activeIssues!: number;

  @ApiProperty({ type: 'integer' })
  overdueBooks!: number;

  @ApiProperty({ type: 'integer' })
  totalTransactions!: number;

  @ApiProperty({ type: 'integer' })
  uniqueBorrowers!: number;

  @ApiProperty({ example: '25.0%' })
  circulationRate!: string;
}

// BPA-LIBRARY (feature 23) projections live in library-bpa-response.dto.ts;
// re-exported so this module's export surface is unchanged.
export {
  LibraryTitleResponseDto,
  LibraryTitleAvailabilityDto,
  LibraryTitleListItemDto,
  LibraryCursorMetaDto,
  LibraryTitlePageResponseDto,
  LibraryCopyResponseDto,
  LibraryLicenceResponseDto,
  LibraryReservationResponseDto,
  LibraryReservationPageResponseDto,
  LibraryLoanResponseDto,
  LibraryLossVersionResponseDto,
  LibraryLossResponseDto,
  LibraryFineObligationResponseDto,
  LibraryFineAppealResponseDto,
} from './library-bpa-response.dto';

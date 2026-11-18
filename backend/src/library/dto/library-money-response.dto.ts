import { ApiProperty, OmitType } from '@nestjs/swagger';

const EXACT_MONEY_PATTERN = '^\\d+\\.\\d{2}$';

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

  @ApiProperty({ type: Number, nullable: true })
  publication_year!: number | null;

  @ApiProperty({ type: String, nullable: true })
  edition!: string | null;

  @ApiProperty()
  category!: string;

  @ApiProperty({ type: String, nullable: true })
  subject!: string | null;

  @ApiProperty()
  language!: string;

  @ApiProperty()
  total_copies!: number;

  @ApiProperty()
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

/** The copy row a copy-bound loan carries on its return result (US-23.5). */
export class LibraryReturnCopyDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty({ format: 'uuid' }) title_id!: string;
  @ApiProperty() copy_identifier!: string;
  @ApiProperty() condition!: string;
  @ApiProperty() status!: string;
  @ApiProperty() custody_version!: number;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  retired_at!: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
  @ApiProperty({ type: String, format: 'date-time' }) updated_at!: string;
}

export class LibraryReturnResponseDto extends OmitType(
  LibraryBorrowingResponseDto,
  ['fine_amount', 'book_id', 'library_books'] as const,
) {
  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'Legacy book of a book-bound loan; null for a copy-bound loan',
  })
  book_id!: string | null;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  copy_id!: string | null;

  @ApiProperty({ type: LibraryBookResponseDto, nullable: true })
  library_books!: LibraryBookResponseDto | null;

  @ApiProperty({ type: LibraryReturnCopyDto, nullable: true })
  library_copies!: LibraryReturnCopyDto | null;

  @ApiProperty({
    type: Boolean,
    description:
      'Physical condition disputed at return, recorded as a separate fact. Never a fine or money amount (BP-LIBRARY-RETURN-001).',
  })
  conditionDisputed!: boolean;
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

  @ApiProperty({ type: Number, nullable: true })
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
  @ApiProperty()
  totalTitles!: number;

  @ApiProperty()
  totalBooks!: number;

  @ApiProperty()
  totalBorrowed!: number;

  @ApiProperty()
  overdueBorrowings!: number;

  @ApiProperty()
  pendingFinesCount!: number;

  @ApiProperty({
    type: String,
    pattern: EXACT_MONEY_PATTERN,
    description: 'Exact total of pending fines; never a JSON number',
  })
  pendingFinesAmount!: string;

  @ApiProperty()
  availableBooks!: number;

  @ApiProperty()
  issuedBooks!: number;

  @ApiProperty()
  activeIssues!: number;

  @ApiProperty()
  overdueBooks!: number;

  @ApiProperty()
  totalTransactions!: number;

  @ApiProperty()
  uniqueBorrowers!: number;

  @ApiProperty({ example: '25.0%' })
  circulationRate!: string;
}

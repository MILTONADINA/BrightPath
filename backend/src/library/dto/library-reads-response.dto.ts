import { ApiProperty } from '@nestjs/swagger';

const EXACT_MONEY_PATTERN = '^\\d+\\.\\d{2}$';

/**
 * FR-006 read-route response shapes. Money is an exact decimal string with its
 * own currency on every row and is never summed across rows or currencies.
 */
export class LibraryCursorPageMetaDto {
  @ApiProperty() total!: number;
  @ApiProperty({ minimum: 1, maximum: 100 }) limit!: number;
  @ApiProperty() hasMore!: boolean;
  @ApiProperty({ type: String, nullable: true }) nextCursor!: string | null;
}

export class LibraryCustodyTransitionDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) copy_id!: string;
  @ApiProperty() version!: number;
  @ApiProperty({
    description:
      'registered, on_loan, returned, lost, damaged, restored, retired',
  })
  event!: string;
  @ApiProperty() condition!: string;
  @ApiProperty({ format: 'uuid' }) recorded_by!: string;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
}

export class LibraryCustodyPageDto {
  @ApiProperty({ type: [LibraryCustodyTransitionDto] })
  data!: LibraryCustodyTransitionDto[];
  @ApiProperty({ type: LibraryCursorPageMetaDto })
  meta!: LibraryCursorPageMetaDto;
}

export class LibraryLossVersionDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) loss_id!: string;
  @ApiProperty() version!: number;
  @ApiProperty({ enum: ['recorded', 'reviewed', 'corrected'] }) event!: string;
  @ApiProperty({ enum: ['lost', 'damaged'] }) kind!: string;
  @ApiProperty({ type: String, nullable: true }) decision!: string | null;
  @ApiProperty({ format: 'uuid' }) copy_id!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  borrowing_id!: string | null;
  @ApiProperty({ type: String, nullable: true }) note!: string | null;
  @ApiProperty({ type: Number, nullable: true })
  supersedes_version!: number | null;
  @ApiProperty({ type: String, nullable: true }) reason!: string | null;
  @ApiProperty({ format: 'uuid' }) recorded_by!: string;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
}

export class LibraryLossRecordDto {
  @ApiProperty({ format: 'uuid' }) loss_id!: string;
  @ApiProperty({ format: 'uuid' }) copy_id!: string;
  @ApiProperty() current_version!: number;
  @ApiProperty({ enum: ['lost', 'damaged'] }) current_kind!: string;
  @ApiProperty({ enum: ['pending_review', 'confirmed', 'dismissed'] })
  review_state!: string;
  @ApiProperty({
    description: 'Every appended version, oldest first',
    type: [LibraryLossVersionDto],
  })
  versions!: LibraryLossVersionDto[];
}

export class LibraryLossPageDto {
  @ApiProperty({ type: [LibraryLossRecordDto] }) data!: LibraryLossRecordDto[];
  @ApiProperty({ type: LibraryCursorPageMetaDto })
  meta!: LibraryCursorPageMetaDto;
}

export class LibraryFineObligationReadDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) fine_id!: string;
  @ApiProperty({ enum: ['loan', 'loss'] }) source_kind!: string;
  @ApiProperty({ format: 'uuid' }) source_id!: string;
  @ApiProperty({
    pattern: EXACT_MONEY_PATTERN,
    description: 'Exact decimal string',
  })
  amount!: string;
  @ApiProperty({ minLength: 3, maxLength: 3 }) currency!: string;
  @ApiProperty({ format: 'uuid' }) policy_version_id!: string;
  @ApiProperty() policy_version!: number;
  @ApiProperty({ type: String, nullable: true }) fine_status!: string | null;
  @ApiProperty({
    pattern: EXACT_MONEY_PATTERN,
    description:
      'Policy cap per source minus every unreleased fine on the same source, in this currency',
  })
  remaining_headroom!: string;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
}

export class LibraryFineObligationPageDto {
  @ApiProperty({ type: [LibraryFineObligationReadDto] })
  data!: LibraryFineObligationReadDto[];
  @ApiProperty({ type: LibraryCursorPageMetaDto })
  meta!: LibraryCursorPageMetaDto;
}

export class LibraryFineAppealReadDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) fine_id!: string;
  @ApiProperty({ format: 'uuid' }) filed_by!: string;
  @ApiProperty({ format: 'date' }) filed_on!: string;
  @ApiProperty() timely!: boolean;
  @ApiProperty() reason!: string;
  @ApiProperty({ pattern: EXACT_MONEY_PATTERN }) disputed_amount!: string;
  @ApiProperty({ type: String, nullable: true }) currency!: string | null;
  @ApiProperty({ enum: ['open', 'upheld', 'reversed'] }) status!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  decided_by!: string | null;
  @ApiProperty({ type: String, format: 'date', nullable: true })
  decided_on!: string | null;
  @ApiProperty({ type: String, nullable: true })
  decision_reason!: string | null;
  @ApiProperty({
    type: String,
    format: 'date',
    nullable: true,
    description:
      'Assessment date plus the bound policy appeal window; null when the fine has no bound policy',
  })
  appeal_window_ends_on!: string | null;
  @ApiProperty({ type: Number, nullable: true }) policy_version!: number | null;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
}

export class LibraryFineAppealPageDto {
  @ApiProperty({ type: [LibraryFineAppealReadDto] })
  data!: LibraryFineAppealReadDto[];
  @ApiProperty({ type: LibraryCursorPageMetaDto })
  meta!: LibraryCursorPageMetaDto;
}

export class LibraryAllocationReadDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) copy_id!:
    string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) licence_id!:
    string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) student_id!:
    string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) staff_id!:
    string | null;
  @ApiProperty({ type: String, nullable: true }) status!: string | null;
  @ApiProperty({ format: 'date-time' }) expiry_date!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  policy_version_id!: string | null;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
}

export class LibraryAllocationPageDto {
  @ApiProperty({ type: [LibraryAllocationReadDto] })
  data!: LibraryAllocationReadDto[];
  @ApiProperty({ type: LibraryCursorPageMetaDto })
  meta!: LibraryCursorPageMetaDto;
}

export class LibraryDeskLoanDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) copy_id!:
    string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) book_id!:
    string | null;
  @ApiProperty({ format: 'uuid' }) borrower_id!: string;
  @ApiProperty({ enum: ['student', 'staff'] }) borrower_type!: string;
  @ApiProperty({ format: 'date' }) borrowed_date!: string;
  @ApiProperty({ format: 'date' }) due_date!: string;
  @ApiProperty({ type: String, format: 'date', nullable: true })
  returned_date!: string | null;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
}

export class LibraryDeskLoanPageDto {
  @ApiProperty({ type: [LibraryDeskLoanDto] }) data!: LibraryDeskLoanDto[];
  @ApiProperty({ type: LibraryCursorPageMetaDto })
  meta!: LibraryCursorPageMetaDto;
}

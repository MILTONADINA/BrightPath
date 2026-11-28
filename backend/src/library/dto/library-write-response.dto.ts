import { ApiProperty } from '@nestjs/swagger';
import {
  LibraryCursorPageMetaDto,
  LibraryLossVersionDto,
} from './library-reads-response.dto';
import { LibraryReturnCopyDto } from './library-money-response.dto';
import { LibraryTitleDetailDto } from './library-title.dto';

/**
 * Response shapes of the library catalogue, copy, licence, loan, loss,
 * reservation and fine-policy writes and lists (INV-CONTRACT-023). Each class
 * mirrors the exact object its service returns: the whole Prisma row the
 * write (or its intent replay) reads, so every column of the model in
 * `backend/prisma/schema.prisma` is listed. `@db.Decimal` is sent as a decimal
 * string, `@db.Date` as a Prisma Date at midnight UTC (ISO date-time), and
 * nullable columns are nullable. `*.response-shape.spec.ts` proves it.
 */

/** `listLibraryTitlesPage`: title rows with availability derived from copies. */
export class LibraryTitlePageView {
  @ApiProperty({ type: [LibraryTitleDetailDto] })
  data!: LibraryTitleDetailDto[];
  @ApiProperty({ type: LibraryCursorPageMetaDto })
  meta!: LibraryCursorPageMetaDto;
}

/** `listLibraryCopiesPage`: whole library_copies rows. */
export class LibraryCopyPageView {
  @ApiProperty({ type: [LibraryReturnCopyDto] })
  data!: LibraryReturnCopyDto[];
  @ApiProperty({ type: LibraryCursorPageMetaDto })
  meta!: LibraryCursorPageMetaDto;
}

/** The library_licences row `registerLicence` / `changeLicence` return. */
export class LibraryLicenceView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String }) entitlement_ref!: string;
  @ApiProperty({ type: 'integer' }) concurrency_limit!: number;
  @ApiProperty({ type: String, format: 'date-time' }) expires_at!: string;
  @ApiProperty({ type: 'integer' }) version!: number;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
  @ApiProperty({ type: String, format: 'date-time' }) updated_at!: string;
}

/** One `listLibraryLicencesPage` row: the licence plus `withActiveSeats`. */
export class LibraryLicenceListItemView extends LibraryLicenceView {
  @ApiProperty({
    type: 'integer',
    description: 'Seats granted and not released',
  })
  active_seats!: number;
}

/** `listLibraryLicencesPage`. */
export class LibraryLicencePageView {
  @ApiProperty({ type: [LibraryLicenceListItemView] })
  data!: LibraryLicenceListItemView[];
  @ApiProperty({ type: LibraryCursorPageMetaDto })
  meta!: LibraryCursorPageMetaDto;
}

/** The library_borrowings row `commitLibraryCopyLoan` creates or replays. */
export class LibraryCopyLoanView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String }) borrower_type!: string;
  @ApiProperty({ type: String, format: 'uuid' }) borrower_id!: string;
  @ApiProperty({
    type: String,
    format: 'date-time',
    description: 'Date-only column, sent at midnight UTC',
  })
  borrowed_date!: string;
  @ApiProperty({
    type: String,
    format: 'date-time',
    description: 'Date-only column, sent at midnight UTC',
  })
  due_date!: string;
  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description: 'Date-only column, sent at midnight UTC',
  })
  returned_date!: string | null;
  @ApiProperty({ type: String }) status!: string;
  @ApiProperty({ type: String, nullable: true })
  condition_at_return!: string | null;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Decimal(10,2) sent as a decimal string, never a JSON number',
  })
  fine_amount!: string | null;
  @ApiProperty({ type: Boolean }) fine_paid!: boolean;
  @ApiProperty({ type: String, nullable: true }) notes!: string | null;
  @ApiProperty({ type: String, format: 'uuid' }) issued_by!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  returned_to!: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
  @ApiProperty({ type: String, format: 'date-time' }) updated_at!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  book_id!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  copy_id!: string | null;
}

/** The whole library_loss_facts row `record` / `correct` append or replay. */
export class LibraryLossFactView extends LibraryLossVersionDto {
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
}

/** The library_reservations row `reserveLibraryAllocation` creates or replays. */
export class LibraryReservationView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  student_id!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  staff_id!: string | null;
  @ApiProperty({ type: String, format: 'date-time' })
  reservation_date!: string;
  @ApiProperty({ type: String, format: 'date-time' }) expiry_date!: string;
  @ApiProperty({ type: String, nullable: true }) status!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  fulfilled_date!: string | null;
  @ApiProperty({ type: String, nullable: true }) notes!: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
  @ApiProperty({ type: String, format: 'date-time' }) updated_at!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  book_id!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  copy_id!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  licence_id!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  organization_id!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  policy_version_id!: string | null;
}

/** The library_reservation_policy_versions row `publishLibraryReservationPolicy` returns. */
export class LibraryReservationPolicyVersionView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: 'integer' }) version!: number;
  @ApiProperty({ type: 'integer' }) hold_hours!: number;
  @ApiProperty({ type: String, format: 'uuid' }) published_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) published_at!: string;
}

/** The library_fine_policy_versions row `publishLibraryFinePolicy` returns. */
export class LibraryFinePolicyVersionView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: 'integer' }) version!: number;
  @ApiProperty({ type: String }) currency!: string;
  @ApiProperty({
    type: String,
    description: 'Decimal(10,2) sent as a decimal string, never a JSON number',
  })
  max_amount_per_source!: string;
  @ApiProperty({ type: 'integer' }) appeal_window_days!: number;
  @ApiProperty({ type: String }) late_appeal_rule!: string;
  @ApiProperty({ type: String, format: 'uuid' }) published_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) published_at!: string;
}

/** The library_fine_appeals row `fileLibraryFineAppeal` creates or replays. */
export class LibraryFineAppealView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) fine_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) filed_by!: string;
  @ApiProperty({
    type: String,
    format: 'date-time',
    description: 'Date-only column, sent at midnight UTC',
  })
  filed_on!: string;
  @ApiProperty({ type: Boolean }) timely!: boolean;
  @ApiProperty({ type: String }) reason!: string;
  @ApiProperty({
    type: String,
    description: 'Decimal(10,2) sent as a decimal string, never a JSON number',
  })
  disputed_amount!: string;
  @ApiProperty({ type: String }) status!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  decided_by!: string | null;
  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description: 'Date-only column, sent at midnight UTC',
  })
  decided_on!: string | null;
  @ApiProperty({ type: String, nullable: true })
  decision_reason!: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

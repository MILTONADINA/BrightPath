import { ApiProperty } from '@nestjs/swagger';
import { Max, Min } from 'class-validator';
import {
  LIBRARY_CUSTODY_STATES,
  LIBRARY_TARGET_KINDS,
} from '../../common/graph-library-policy-helper';
import { EXACT_DECIMAL_PATTERN } from './library-response-patterns';
// ============ BPA-LIBRARY (feature 23) response projections ============
//
// justified: `amount_minor` is an exact INTEGER count of minor currency units
// (FR-009, SC-005), never a float; `amount` is its exact decimal string.

export class LibraryTitleResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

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

  @ApiProperty({
    type: 'integer',
    description: 'Compare-and-set version of this record',
  })
  version!: number;

  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  updated_at!: string;
}

export class LibraryTitleAvailabilityDto {
  @ApiProperty({
    type: 'integer',
    description: 'Copies currently on the shelf',
  })
  available!: number;

  @ApiProperty({ type: 'integer' })
  reserved!: number;

  @ApiProperty({ type: 'integer' })
  on_loan!: number;

  @ApiProperty({ type: 'integer' })
  lost!: number;

  @ApiProperty({ type: 'integer' })
  retired!: number;

  @ApiProperty({
    type: 'integer',
    description: 'available + reserved + on_loan',
  })
  circulating!: number;
}

export class LibraryTitleListItemDto extends LibraryTitleResponseDto {
  @ApiProperty({
    type: LibraryTitleAvailabilityDto,
    description: 'Derived by counting copies by custody state; never stored',
  })
  availability!: LibraryTitleAvailabilityDto;
}

export class LibraryCursorMetaDto {
  @ApiProperty({ type: 'integer' })
  total!: number;

  @ApiProperty({ type: 'integer', minimum: 1, maximum: 100 })
  @Min(1)
  @Max(100)
  limit!: number;

  @ApiProperty()
  hasMore!: boolean;

  @ApiProperty({ type: String, nullable: true })
  nextCursor!: string | null;
}

export class LibraryTitlePageResponseDto {
  @ApiProperty({ type: Boolean, enum: [true] })
  success!: true;

  @ApiProperty({
    type: LibraryTitleListItemDto,
    isArray: true,
    maxItems: 100,
  })
  data!: LibraryTitleListItemDto[];

  @ApiProperty({ type: LibraryCursorMetaDto })
  meta!: LibraryCursorMetaDto;
}

export class LibraryCopyResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  organization_id!: string;

  @ApiProperty({ format: 'uuid' })
  title_id!: string;

  @ApiProperty()
  copy_identifier!: string;

  @ApiProperty()
  condition!: string;

  @ApiProperty({ type: String, nullable: true })
  shelf_location!: string | null;

  @ApiProperty({ enum: LIBRARY_CUSTODY_STATES })
  custody_state!: string;

  @ApiProperty({
    type: 'integer',
    description: 'Custody compare-and-set version',
  })
  version!: number;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  retired_at!: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
}

export class LibraryLicenceResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  organization_id!: string;

  @ApiProperty({ format: 'uuid' })
  title_id!: string;

  @ApiProperty()
  entitlement_ref!: string;

  @ApiProperty({ type: 'integer' })
  concurrency_limit!: number;

  @ApiProperty({ type: String, format: 'date-time' })
  expires_at!: string;

  @ApiProperty({ type: 'integer' })
  version!: number;
}

export class LibraryReservationResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  organization_id!: string;

  @ApiProperty({ enum: LIBRARY_TARGET_KINDS })
  target_kind!: string;

  @ApiProperty({ format: 'uuid' })
  target_id!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  student_id!: string | null;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  staff_id!: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  expiry_date!: string;

  @ApiProperty({ enum: ['active', 'cancelled', 'expired', 'fulfilled'] })
  status!: string;
}

export class LibraryReservationPageResponseDto {
  @ApiProperty({ type: Boolean, enum: [true] })
  success!: true;

  @ApiProperty({
    type: LibraryReservationResponseDto,
    isArray: true,
    maxItems: 100,
  })
  data!: LibraryReservationResponseDto[];

  @ApiProperty({ type: LibraryCursorMetaDto })
  meta!: LibraryCursorMetaDto;
}

export class LibraryLoanResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  organization_id!: string;

  @ApiProperty({ format: 'uuid' })
  copy_id!: string;

  @ApiProperty({ enum: ['student', 'staff'] })
  borrower_type!: string;

  @ApiProperty({ format: 'uuid' })
  borrower_id!: string;

  @ApiProperty({ type: String, format: 'date' })
  due_on!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  loaned_at!: string;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  returned_at!: string | null;

  @ApiProperty({ type: String, nullable: true })
  return_condition!: string | null;

  @ApiProperty({
    description:
      'A disputed return condition is a separate fact, never a block',
  })
  condition_disputed!: boolean;

  @ApiProperty({
    required: false,
    description: 'True when this return had already been recorded',
  })
  duplicate?: boolean;
}

export class LibraryLossVersionResponseDto {
  @ApiProperty({ type: 'integer' })
  version!: number;

  @ApiProperty({ enum: ['LOST', 'DAMAGED'] })
  kind!: string;

  @ApiProperty()
  notes!: string;

  @ApiProperty({ format: 'uuid' })
  recorded_by!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  reviewed_by!: string | null;

  @ApiProperty({ type: 'integer', nullable: true })
  supersedes_version!: number | null;
}

export class LibraryLossResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  organization_id!: string;

  @ApiProperty({ format: 'uuid' })
  copy_id!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  loan_id!: string | null;

  @ApiProperty({ type: 'integer', description: 'Version a reviewer must cite' })
  latest_version!: number;

  @ApiProperty({ enum: ['RECORDED', 'REVIEWED', 'CORRECTED'] })
  state!: string;

  @ApiProperty({
    type: LibraryLossVersionResponseDto,
    isArray: true,
    maxItems: 100,
    description: 'The most recent 100 versions, oldest first',
  })
  versions!: LibraryLossVersionResponseDto[];
}

export class LibraryFineObligationResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  organization_id!: string;

  @ApiProperty({ enum: ['LOAN', 'LOSS'] })
  source_kind!: string;

  @ApiProperty({ format: 'uuid' })
  source_id!: string;

  @ApiProperty({ enum: ['student', 'staff'] })
  borrower_type!: string;

  @ApiProperty({ format: 'uuid' })
  borrower_id!: string;

  @ApiProperty({
    type: String,
    pattern: EXACT_DECIMAL_PATTERN,
    description: 'Exact decimal in the stated currency; never a JSON number',
  })
  amount!: string;

  @ApiProperty({
    type: 'integer',
    description: 'Exact integer minor units of `currency`',
  })
  amount_minor!: number; // justified: exact integer minor currency units (FR-009), never a float

  @ApiProperty({ example: 'KES' })
  currency!: string;

  @ApiProperty()
  policy_version!: string;

  @ApiProperty({ description: 'Finance ledger entry that carries the balance' })
  ledger_ref!: string;

  @ApiProperty({ enum: ['ASSESSED', 'DISPUTED', 'REVERSED'] })
  state!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  assessed_at!: string;
}

export class LibraryFineAppealResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  fine_id!: string;

  @ApiProperty({ enum: ['OPEN', 'DECIDED'] })
  state!: string;

  @ApiProperty({
    description: 'Filed after the policy window under its late-appeal rule',
  })
  late!: boolean;

  @ApiProperty({
    type: String,
    pattern: EXACT_DECIMAL_PATTERN,
    description: 'Disputed amount preserved verbatim at filing',
  })
  disputed_amount!: string;

  @ApiProperty({ example: 'KES' })
  currency!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  filed_at!: string;

  @ApiProperty({ enum: ['UPHELD', 'REVERSED'], nullable: true, type: String })
  decision!: string | null;

  @ApiProperty({ type: String, nullable: true })
  decision_reasoning!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  decided_at!: string | null;
}

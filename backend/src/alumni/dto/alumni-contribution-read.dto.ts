import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsUUID,
  Matches,
  Max,
  Min,
} from 'class-validator';
import { DECLARED_LIFECYCLE_STATES } from '../alumni-contribution-model-rules.helper';

/**
 * BPB-ALUMNI-CONTRIBUTION-MODEL - contribution read contracts (US-44.1, FR-007).
 *
 * GET /alumni/contributions and GET /alumni/contributions/{id}. No response
 * class here has an amount, tax or receipt property: money is only a finance
 * settlement reference (FR-005) and tax treatment is never asserted (FR-009).
 */

export const CONTRIBUTION_READ_FAMILIES = [
  'finance',
  'in_kind',
  'engagement',
  'LEGACY_UNVERIFIED',
] as const;

export type ContributionReadFamily =
  (typeof CONTRIBUTION_READ_FAMILIES)[number];

const LOCAL_DATE = /^\d{4}-\d{2}-\d{2}$/;

export class AlumniContributionReadQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 25;

  @ApiPropertyOptional({
    description: 'Contribution id of the last row on the prior page (keyset)',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  after?: string;

  @ApiPropertyOptional({
    description: 'One contribution family',
    enum: [...CONTRIBUTION_READ_FAMILIES],
  })
  @IsOptional()
  @IsIn(CONTRIBUTION_READ_FAMILIES)
  family?: ContributionReadFamily;

  @ApiPropertyOptional({
    description: "A state of the family's own lifecycle",
    enum: [...DECLARED_LIFECYCLE_STATES],
  })
  @IsOptional()
  @IsIn(DECLARED_LIFECYCLE_STATES)
  state?: string;

  @ApiPropertyOptional({ description: 'Alumnus filter', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  alumni_id?: string;

  @ApiPropertyOptional({
    description:
      'First school-local date (YYYY-MM-DD) of the period, matched against the stored school-local value of the offer instant. Records with no offer instant (finance links, legacy rows) match no period.',
    format: 'date',
    example: '2026-03-01',
  })
  @IsOptional()
  @Matches(LOCAL_DATE)
  @IsISO8601({ strict: true })
  from?: string;

  @ApiPropertyOptional({
    description:
      'Last school-local date (YYYY-MM-DD) of the period, inclusive; same matching rule as `from`.',
    format: 'date',
    example: '2026-03-31',
  })
  @IsOptional()
  @Matches(LOCAL_DATE)
  @IsISO8601({ strict: true })
  to?: string;
}

export class AlumniContributionInstantDto {
  @ApiProperty({
    description: 'Value in the school-local calendar, as written by the source',
    example: '2026-04-10T09:15:00',
  })
  local!: string;

  @ApiProperty({ description: 'Timezone/calendar version of the local value' })
  timezone_calendar_version!: string;

  @ApiProperty({ description: 'Operation that produced the instant' })
  source!: string;
}

/** The five authoritative instants, always separate fields (FR-007). */
export class AlumniContributionInstantsDto {
  @ApiProperty({ type: AlumniContributionInstantDto, nullable: true })
  offer_at!: AlumniContributionInstantDto | null;

  @ApiProperty({ type: AlumniContributionInstantDto, nullable: true })
  receipt_at!: AlumniContributionInstantDto | null;

  @ApiProperty({ type: AlumniContributionInstantDto, nullable: true })
  acceptance_at!: AlumniContributionInstantDto | null;

  @ApiProperty({ type: AlumniContributionInstantDto, nullable: true })
  allocation_at!: AlumniContributionInstantDto | null;

  @ApiProperty({ type: AlumniContributionInstantDto, nullable: true })
  service_completed_at!: AlumniContributionInstantDto | null;
}

export class AlumniContributionReadItemDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: [...CONTRIBUTION_READ_FAMILIES] })
  family!: string;

  @ApiProperty({
    description: "State of the family's own lifecycle",
    enum: [...DECLARED_LIFECYCLE_STATES],
  })
  state!: string;

  @ApiProperty({ format: 'uuid' })
  alumni_id!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  relationship_version_id!: string | null;

  @ApiProperty({
    type: String,
    description: 'Exact finance settlement reference; the only money source',
    format: 'uuid',
    nullable: true,
  })
  finance_settlement_id!: string | null;

  @ApiProperty({ type: AlumniContributionInstantsDto })
  instants!: AlumniContributionInstantsDto;
}

export class AlumniContributionReadPageDto {
  @ApiProperty({ type: [AlumniContributionReadItemDto] })
  items!: AlumniContributionReadItemDto[];

  @ApiProperty({
    type: String,
    description: 'Pass as `after` for the next page; null on the last page',
    format: 'uuid',
    nullable: true,
  })
  next_cursor!: string | null;
}

export class AlumniContributionAcceptanceVersionDto {
  @ApiProperty({ minimum: 1 })
  version_no!: number;

  @ApiProperty({ format: 'uuid' })
  valuation_policy_version_id!: string;

  @ApiProperty({
    enum: ['pending', 'received', 'partially_received', 'not_received'],
  })
  custody_outcome!: string;

  @ApiProperty({ format: 'date-time' })
  accepted_at!: string;

  @ApiProperty({
    description: 'Version this record corrects; null for an acceptance',
    nullable: true,
    type: Number,
  })
  corrects_version_no!: number | null;
}

export class AlumniContributionCustodyCompletionDto {
  @ApiProperty({ minimum: 1 })
  acceptance_version_no!: number;

  @ApiProperty({ description: 'Independent custody evidence reference' })
  evidence_reference!: string;

  @ApiProperty({ enum: ['received', 'partially_received'] })
  custody_outcome!: string;

  @ApiProperty({ format: 'date-time' })
  completed_at!: string;
}

export class AlumniContributionReadDetailDto extends AlumniContributionReadItemDto {
  @ApiProperty({
    type: String,
    description: 'Restricted-purpose allocation reference (no amount)',
    format: 'uuid',
    nullable: true,
  })
  restricted_allocation_id!: string | null;

  @ApiProperty({
    description:
      'In-kind only: acceptance versions, newest first, at most 100. Empty for other families.',
    type: [AlumniContributionAcceptanceVersionDto],
  })
  acceptance_versions!: AlumniContributionAcceptanceVersionDto[];

  @ApiProperty({
    description: 'True when older acceptance versions were left out',
  })
  acceptance_versions_truncated!: boolean;

  @ApiProperty({
    description:
      'In-kind only: the evidenced custody completion of the latest completed acceptance; null until evidenced.',
    type: AlumniContributionCustodyCompletionDto,
    nullable: true,
  })
  custody_completion!: AlumniContributionCustodyCompletionDto | null;

  @ApiProperty({
    type: String,
    description:
      "In-kind only: the approved valuation policy version an acceptance would cite for the record's school; null when none is approved (acceptance is then refused).",
    format: 'uuid',
    nullable: true,
  })
  approved_valuation_policy_version_id!: string | null;
}

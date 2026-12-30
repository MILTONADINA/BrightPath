import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';
import { TertiaryPageQueryDto, TertiarySchoolDto } from './tertiary-base.dto';

/**
 * Staff read side of the feature-84 admissions lane (FR-002, FR-003, FR-006,
 * FR-007). Every view is a staff projection: no applicant principal id, no
 * declared-conflict list, no evidence payload (the reviewer packet is the
 * existing `GET applications/:id/packet` and is not duplicated here).
 */

/** AdmissionCase status vocabulary (spec: Key Entities). */
export const TERTIARY_ADMISSION_CASE_STATUSES = [
  'SUBMITTED',
  'UNDER_REVIEW',
  'EVIDENCE_REQUESTED',
  'OFFERED',
  'WAITLISTED',
  'REFUSED',
  'OFFER_ACCEPTED',
  'OFFER_DECLINED',
  'EXPIRED',
] as const;
export type TertiaryAdmissionCaseStatus =
  (typeof TERTIARY_ADMISSION_CASE_STATUSES)[number];

/** Queue filter on the CALLER's own conflict with a case (conflict badge). */
export const TERTIARY_CONFLICT_FILTER = ['true', 'false'] as const;

export class TertiaryAdmissionCaseListQueryDto extends TertiaryPageQueryDto {
  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Programme offering the cases applied to',
  })
  @IsOptional()
  @IsUUID()
  offering_id?: string;

  @ApiPropertyOptional({ enum: TERTIARY_ADMISSION_CASE_STATUSES })
  @IsOptional()
  @IsIn([...TERTIARY_ADMISSION_CASE_STATUSES])
  status?: TertiaryAdmissionCaseStatus;

  @ApiPropertyOptional({
    enum: TERTIARY_CONFLICT_FILTER,
    description:
      'true: only cases the caller is conflicted on; false: only cases they are not',
  })
  @IsOptional()
  @IsIn([...TERTIARY_CONFLICT_FILTER])
  conflicted?: (typeof TERTIARY_CONFLICT_FILTER)[number];
}

export class TertiaryAdmissionCaseQueryDto extends TertiarySchoolDto {}

/** Waitlist positions of one offering, in priority order (keyset on rank). */
export class TertiaryWaitlistPositionListQueryDto extends TertiarySchoolDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    minimum: 0,
    description: 'Return positions ranked after this priority rank',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(2147483647)
  after_rank?: number;
}

// ------------------------------------------------------------------ views

export class TertiaryAdmissionOfferingFacetView {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() programme_ref!: string;
  @ApiProperty() title!: string;
}

export class TertiaryAdmissionCaseItemView {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) offering_id!: string;

  @ApiProperty({ type: String, nullable: true })
  programme_ref!: string | null;

  @ApiProperty({ type: String, nullable: true })
  programme_title!: string | null;

  @ApiProperty({
    description: 'Opaque applicant reference (never a principal id)',
  })
  applicant_ref!: string;

  @ApiProperty({ enum: TERTIARY_ADMISSION_CASE_STATUSES }) status!: string;
  @ApiProperty() version!: number;
  @ApiProperty() evidence_status!: string;

  @ApiProperty({
    description:
      'The caller is the applicant or a declared conflict on this case (badge only)',
  })
  reviewer_conflicted!: boolean;

  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'Committed enrolment of this case, when one exists',
  })
  enrolment_id!: string | null;

  @ApiProperty({ type: String, format: 'date-time' }) submitted_at!: string;
}

export class TertiaryAdmissionCasePageView {
  @ApiProperty({ type: [TertiaryAdmissionCaseItemView] })
  data!: TertiaryAdmissionCaseItemView[];

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Pass as `after` for the next page',
  })
  next_cursor!: string | null;

  @ApiProperty({
    type: [TertiaryAdmissionOfferingFacetView],
    description:
      'Programme offerings of the school for the filter (at most 100)',
  })
  offerings!: TertiaryAdmissionOfferingFacetView[];
}

export class TertiaryOfferResponseHistoryItemView {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) decision_id!: string;

  @ApiProperty({ enum: ['ACCEPT', 'DECLINE', 'REQUEST_CORRECTION'] })
  response!: string;

  @ApiProperty({ type: String, format: 'date-time' }) responded_at!: string;
}

export class TertiaryOfferVersionView {
  @ApiProperty({ format: 'uuid' }) decision_id!: string;
  @ApiProperty({ description: 'Offer version (decision base version)' })
  offer_version!: number;

  @ApiProperty() notice_ref!: string;
  @ApiProperty({ type: String, format: 'date-time' }) appeal_until!: string;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  offer_expires_at!: string | null;

  @ApiProperty({ type: String, format: 'date-time' }) decided_at!: string;
}

export class TertiaryAdmissionOfferView {
  @ApiProperty({ format: 'uuid' }) case_id!: string;
  @ApiProperty({ enum: TERTIARY_ADMISSION_CASE_STATUSES }) case_status!: string;

  @ApiProperty({ type: TertiaryOfferVersionView, description: 'Latest offer' })
  current!: TertiaryOfferVersionView;

  @ApiProperty({
    description: 'Server clock says the latest offer is past its expiry',
  })
  expired!: boolean;

  @ApiProperty({
    description: 'IANA timezone of the school, for the local-time countdown',
  })
  school_timezone!: string;

  @ApiProperty({ type: String, format: 'date-time' }) server_now!: string;

  @ApiProperty({
    type: [TertiaryOfferVersionView],
    description: 'Every offer version of the case, oldest first (bounded)',
  })
  versions!: TertiaryOfferVersionView[];

  @ApiProperty({ type: [TertiaryOfferResponseHistoryItemView] })
  responses!: TertiaryOfferResponseHistoryItemView[];
}

export class TertiaryWaitlistHistoryEventView {
  @ApiProperty() event!: string;
  @ApiProperty({ type: String, format: 'date-time' }) at!: string;
}

export class TertiaryWaitlistOfferView {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() state!: string;
  @ApiProperty({ type: String, format: 'date-time' }) expires_at!: string;

  @ApiProperty({ type: [TertiaryWaitlistHistoryEventView] })
  response_history!: TertiaryWaitlistHistoryEventView[];
}

export class TertiaryWaitlistPositionItemView {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) offering_id!: string;
  @ApiProperty({ format: 'uuid' }) case_id!: string;
  @ApiProperty() priority_rank!: number;
  @ApiProperty({ format: 'uuid' }) policy_version_id!: string;
  @ApiProperty() state!: string;

  @ApiProperty({
    type: TertiaryWaitlistOfferView,
    nullable: true,
    description: 'Latest waitlist offer of this position, when one exists',
  })
  latest_offer!: TertiaryWaitlistOfferView | null;
}

export class TertiaryWaitlistPositionPageView {
  @ApiProperty({ type: [TertiaryWaitlistPositionItemView] })
  data!: TertiaryWaitlistPositionItemView[];

  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'Pass as `after_rank` for the next page',
  })
  next_rank!: number | null;

  @ApiProperty({ type: String, format: 'date-time' }) server_now!: string;
}

export class TertiaryCaseWaitlistView {
  @ApiProperty({ format: 'uuid' }) case_id!: string;

  @ApiProperty({ type: [TertiaryWaitlistPositionItemView] })
  positions!: TertiaryWaitlistPositionItemView[];

  @ApiProperty({ type: String }) school_timezone!: string;
  @ApiProperty({ type: String, format: 'date-time' }) server_now!: string;
}

export class TertiaryAdmissionIdentifierReadView {
  @ApiProperty({ format: 'uuid' }) enrolment_id!: string;

  @ApiProperty({
    type: String,
    nullable: true,
    description:
      'Null until the server allocates it after the enrolment commits',
  })
  admission_number!: string | null;

  @ApiProperty({ type: String, nullable: true })
  format_version!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  allocated_at!: string | null;
}

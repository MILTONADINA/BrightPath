import { ApiProperty } from '@nestjs/swagger';
import { OFFER_INTENT_OPERATIONS } from './recruitment-offer-model.helper';
import { OFFER_STATES } from './recruitment-policy.helper';

/** One immutable offer version as staff see it (projectOffer). */
export class RecruitmentOfferViewDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  requisition_id!: string;

  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description:
      'Null only on legacy rows written before offers referenced an application.',
  })
  application_id!: string | null;

  @ApiProperty({ minimum: 1 })
  version_no!: number;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  supersedes_offer_id!: string | null;

  @ApiProperty({
    example: '1200.00',
    description: 'Exact decimal string, never a JSON number.',
  })
  compensation_min!: string;

  @ApiProperty({
    example: '1500.00',
    description: 'Exact decimal string, never a JSON number.',
  })
  compensation_max!: string;

  @ApiProperty({ description: 'ISO 4217 currency code.' })
  currency!: string;

  @ApiProperty({ format: 'date', example: '2026-01-15' })
  start_date!: string;

  @ApiProperty()
  terms_ref!: string;

  @ApiProperty({
    description: 'SHA-256 of the canonical terms: the exact version accepted.',
  })
  terms_digest!: string;

  @ApiProperty({ enum: OFFER_STATES })
  state!: string;

  @ApiProperty({ type: String, nullable: true })
  decision_evidence_ref!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  decided_at!: string | null;

  @ApiProperty({ format: 'date-time' })
  issued_at!: string;
}

/** One keyset page of offer versions; `has_more` declares completeness. */
export class RecruitmentOfferPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: [RecruitmentOfferViewDto] })
  data!: RecruitmentOfferViewDto[];

  @ApiProperty()
  has_more!: boolean;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_after!: string | null;
}

/** The offer an earlier intent acted on, with its current state. */
export class RecruitmentOfferIntentOutcomeDto {
  @ApiProperty({ format: 'uuid' })
  intent_id!: string;

  @ApiProperty({ enum: OFFER_INTENT_OPERATIONS })
  operation!: (typeof OFFER_INTENT_OPERATIONS)[number];

  @ApiProperty({ type: RecruitmentOfferViewDto })
  offer!: RecruitmentOfferViewDto;
}

/** Conversion side effects: always zero (FR-002). */
export class RecruitmentConversionSideEffectsDto {
  @ApiProperty({ enum: [0] })
  roleGrants!: 0;

  @ApiProperty({ enum: [0] })
  sessions!: 0;

  @ApiProperty({ enum: [0] })
  accounts!: 0;

  @ApiProperty({ enum: [0] })
  payees!: 0;
}

/** The conversion of an accepted offer into employment. */
export class RecruitmentConversionViewDto {
  @ApiProperty({ format: 'uuid' })
  offer_id!: string;

  @ApiProperty({ enum: ['completed', 'abandoned'] })
  state!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  employment_id!: string | null;

  @ApiProperty({
    type: RecruitmentConversionSideEffectsDto,
    description:
      'Conversion grants no access and creates no person, payee or account.',
  })
  side_effects!: RecruitmentConversionSideEffectsDto;
}

/** One recorded offer delivery attempt. */
export class RecruitmentOfferDeliveryViewDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({
    description: 'Notification channel name as configured for the adapter.',
  })
  channel!: string;

  @ApiProperty({ enum: ['delivered', 'failed'] })
  state!: string;

  @ApiProperty({ type: String, nullable: true })
  receipt_id!: string | null;

  @ApiProperty({ format: 'date-time' })
  recorded_at!: string;
}

/** A delivery result: the unchanged offer and the delivery record. */
export class RecruitmentOfferDeliveryResultDto {
  @ApiProperty({ type: RecruitmentOfferViewDto })
  offer!: RecruitmentOfferViewDto;

  @ApiProperty({ type: RecruitmentOfferDeliveryViewDto })
  delivery!: RecruitmentOfferDeliveryViewDto;
}

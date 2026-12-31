import { CanonicalUuid } from '../../common/validation/canonical-uuid';
import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsUUID } from 'class-validator';

/** The closed purposes a payment-plan case may be referred for (FR-026). */
export const REFERRAL_PURPOSES = ['support', 'aid'] as const;
export type ReferralPurpose = (typeof REFERRAL_PURPOSES)[number];

/**
 * POST /finance/plan-agreements/:id/referrals. The recipient is the one actor
 * who may read the minimum disclosure; the plan comes from the path and the
 * authority from the server, never from the body.
 */
export class FinanceAdjustmentsCreateReferralDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('4')
  intent_id!: string;

  @ApiProperty({ enum: REFERRAL_PURPOSES })
  @IsIn(REFERRAL_PURPOSES)
  purpose!: ReferralPurpose;

  @ApiProperty({
    format: 'uuid',
    description: 'The one actor who may read the minimum referral fields',
  })
  @CanonicalUuid()
  @IsUUID('4')
  recipient_id!: string;
}

/** The referral record as the authorising staff see it (create and revoke). */
export class FinanceAdjustmentsReferralResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) agreement_id!: string;
  @ApiProperty({ enum: REFERRAL_PURPOSES }) purpose!: ReferralPurpose;
  @ApiProperty({ format: 'uuid' }) recipient_id!: string;
  @ApiProperty({
    description: 'The capability that allowed the referral, server-derived',
  })
  authority_capability!: string;
  @ApiProperty({ format: 'uuid' }) authorised_by!: string;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  revoked_at!: string | null;
  @ApiProperty() replayed!: boolean;
}

/**
 * GET /finance/plan-referrals/:id: the allowlisted minimum the recipient may
 * read. There is no payer, family, installment, balance or plan-term field.
 */
export class FinanceAdjustmentsReferralDisclosureDto {
  @ApiProperty({ format: 'uuid' }) referral_id!: string;
  @ApiProperty({ enum: REFERRAL_PURPOSES }) purpose!: ReferralPurpose;
  @ApiProperty({ format: 'uuid', description: 'The referred learner' })
  student_id!: string;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
}

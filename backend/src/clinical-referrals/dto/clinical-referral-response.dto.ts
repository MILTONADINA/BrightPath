import { ApiProperty } from '@nestjs/swagger';

/**
 * Response shape of the referral issue and update routes (INV-CONTRACT-023):
 * exactly `toReferralResult` (clinical-referral.helper.ts). Dispatch outcome
 * and clinician follow-up are separate fields.
 */
export class ClinicalReferralView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: 'integer' }) version_no!: number;
  @ApiProperty({ type: String }) dispatch_state!: string;
  @ApiProperty({ type: String }) follow_up_state!: string;
  @ApiProperty({ type: Boolean }) replayed!: boolean;
}

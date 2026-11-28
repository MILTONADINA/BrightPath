import { ApiProperty } from '@nestjs/swagger';

/**
 * Response shape of `POST /clinical/obligations` (INV-CONTRACT-023): exactly
 * `toObligationResult` (clinical-billing.helper.ts). Money is the canonical
 * two-decimal string of `amount numeric(12,2)`; no learner or encounter link.
 */
export class ClinicalObligationView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String }) service_item_ref!: string;
  @ApiProperty({ type: String }) currency_code!: string;

  @ApiProperty({ type: String, description: 'Two-decimal money string' })
  amount!: string;

  @ApiProperty({ type: String }) payer_ref!: string;
  @ApiProperty({ type: String }) obligation_state!: string;
  @ApiProperty({ type: String }) dispatch_state!: string;
  @ApiProperty({ type: Boolean }) replayed!: boolean;
}

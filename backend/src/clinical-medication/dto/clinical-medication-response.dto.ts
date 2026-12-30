import { ApiProperty } from '@nestjs/swagger';

/**
 * Response shapes of the medication routes (INV-CONTRACT-023). References
 * only: no learner, dose or diagnosis is returned.
 */

/** `toOrderResult` (medication-order.service.ts). */
export class ClinicalMedicationOrderView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) order_group_id!: string;
  @ApiProperty({ type: 'integer' }) version_no!: number;
  @ApiProperty({ type: String }) medication_ref!: string;
  @ApiProperty({ type: String }) dose_instruction_ref!: string;
  @ApiProperty({ type: String }) safety_review_ref!: string;
  @ApiProperty({ type: Boolean }) replayed!: boolean;
}

/** `ClinicalMedicationAdministrationService.record` (first write and replay). */
export class ClinicalMedicationAdministrationView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, enum: ['administered'] }) outcome!: string;
  @ApiProperty({ type: Boolean }) replayed!: boolean;
}

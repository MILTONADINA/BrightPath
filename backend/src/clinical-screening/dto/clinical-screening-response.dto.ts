import { ApiProperty } from '@nestjs/swagger';

/**
 * Response shape of the screening record and correction routes
 * (INV-CONTRACT-023): exactly `toScreeningResult`
 * (clinical-screening.review.helper.ts). No diagnosis or exclusion.
 */
export class ClinicalScreeningObservationView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) observation_group_id!: string;
  @ApiProperty({ type: 'integer' }) version_no!: number;
  @ApiProperty({ type: String }) review_state!: string;
  @ApiProperty({ type: [String] }) review_reason_codes!: string[];
  @ApiProperty({ type: Boolean }) replayed!: boolean;
}

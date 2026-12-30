import { ApiProperty } from '@nestjs/swagger';

/**
 * Response shape of `POST /clinical/emergency-actions` (INV-CONTRACT-023):
 * the object `ClinicalEmergencyActionService.record` builds on both the first
 * write and the replay.
 */
export class ClinicalEmergencyActionView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String }) review_state!: string;
  @ApiProperty({ type: String }) dispatch_state!: string;
  @ApiProperty({ type: Boolean }) replayed!: boolean;
}

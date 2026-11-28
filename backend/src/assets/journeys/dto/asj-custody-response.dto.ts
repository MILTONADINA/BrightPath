import { ApiProperty } from '@nestjs/swagger';

/**
 * Feature 58 reservation, handover, acknowledgement and assignment-transition
 * responses (INV-CONTRACT-023): the whole stored Prisma row, identical on the
 * first write and on a replay. Timestamptz columns serialise as ISO-8601.
 */

/** `asset_reservations` row (AssetJourneyHandoverService.reserve). */
export class AssetJourneyReservationRowDto {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) asset_id!: string;
  @ApiProperty({ type: 'integer' }) base_custody_version!: number;
  @ApiProperty({ type: String, format: 'uuid' }) recipient_id!: string;
  @ApiProperty({ type: String }) state!: string;
  @ApiProperty({ type: 'integer' }) state_version!: number;
  @ApiProperty({ type: String, format: 'uuid' }) reserved_by!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  approved_by!: string | null;
  @ApiProperty({ type: String, format: 'uuid' }) intent_id!: string;
  @ApiProperty({ type: String }) request_digest!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
  @ApiProperty({ type: String, format: 'date-time' }) updated_at!: string;
}

/** `asset_handovers` row (AssetJourneyHandoverService.createHandover). */
export class AssetJourneyHandoverRowDto {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) handover_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) reservation_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) asset_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) recipient_id!: string;
  @ApiProperty({ type: String }) state!: string;
  @ApiProperty({ type: String, format: 'date-time' }) expires_at!: string;
  @ApiProperty({ type: String, format: 'uuid' }) created_by!: string;
  @ApiProperty({ type: String }) request_digest!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
  @ApiProperty({ type: String, format: 'date-time' }) updated_at!: string;
}

/** `asset_handover_acks` row (applyAcknowledgement, or the stored one on a replay). */
export class AssetJourneyHandoverAckRowDto {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) handover_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) acknowledged_by!: string;
  @ApiProperty({ type: 'integer' }) custody_version!: number;
  @ApiProperty({ type: String, format: 'uuid' }) intent_id!: string;
  @ApiProperty({ type: String, format: 'date-time' }) acknowledged_at!: string;
}

/** `asset_assignment_transitions` row (AssetJourneyTransitionsService.transition). */
export class AssetJourneyTransitionRowDto {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) asset_id!: string;
  @ApiProperty({ type: String }) kind!: string;
  @ApiProperty({ type: String }) outcome!: string;
  @ApiProperty({ type: 'integer' }) base_custody_version!: number;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  from_holder_id!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  to_holder_id!: string | null;
  @ApiProperty({ type: String }) reason!: string;
  @ApiProperty({ type: String, format: 'uuid' }) actor_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) intent_id!: string;
  @ApiProperty({ type: String }) request_digest!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

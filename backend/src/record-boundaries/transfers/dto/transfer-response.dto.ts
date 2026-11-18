import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

const STATES = [
  'requested',
  'source_approved',
  'source_refused',
  'destination_accepted',
  'destination_refused',
];

/** The approved packet: references and dates only (FR-035). */
export class RecordBoundariesTransferPacketResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  learner_id!: string;

  @ApiProperty({ format: 'uuid' })
  source_organization_id!: string;

  @ApiProperty({ format: 'uuid' })
  destination_organization_id!: string;

  @ApiProperty({ example: '2027-01-11' })
  effective_date!: string;

  @ApiProperty({ enum: STATES })
  state!: string;

  @ApiProperty({ enum: ['approve', 'refuse'], nullable: true, type: String })
  source_decision!: string | null;

  @ApiProperty({ enum: ['accept', 'refuse'], nullable: true, type: String })
  destination_decision!: string | null;
}

/** Source-school view: the packet plus the source decision record. */
export class RecordBoundariesTransferSourceViewResponseDto extends RecordBoundariesTransferPacketResponseDto {
  @ApiProperty({ format: 'uuid' })
  requested_by!: string;

  @ApiPropertyOptional({ format: 'uuid', nullable: true, type: String })
  source_decided_by!: string | null;

  @ApiPropertyOptional({ format: 'date-time', nullable: true, type: String })
  source_decided_at!: string | null;

  @ApiPropertyOptional({ nullable: true, type: String })
  source_reason!: string | null;

  @ApiPropertyOptional({ format: 'date-time', nullable: true, type: String })
  destination_decided_at!: string | null;

  @ApiProperty({ format: 'date-time' })
  created_at!: string;
}

/** Destination-school view: the packet plus the destination decision record. */
export class RecordBoundariesTransferDestinationViewResponseDto extends RecordBoundariesTransferPacketResponseDto {
  @ApiPropertyOptional({ format: 'uuid', nullable: true, type: String })
  destination_decided_by!: string | null;

  @ApiPropertyOptional({ format: 'date-time', nullable: true, type: String })
  destination_decided_at!: string | null;

  @ApiPropertyOptional({ nullable: true, type: String })
  destination_reason!: string | null;
}

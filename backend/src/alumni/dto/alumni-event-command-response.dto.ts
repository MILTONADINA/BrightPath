import { ApiProperty } from '@nestjs/swagger';

/**
 * INV-CONTRACT-023: BPB-ALUMNI-EVENT-MODEL bodies that published no schema,
 * exactly as their helpers build them (replays return the same projection).
 */

/** receiptView: the reservation receipt (requestReservation, first write or replay). */
export class AlumniEventModelReservationReceiptResponseDto {
  @ApiProperty({ type: String, format: 'uuid' })
  reservation_id!: string;

  @ApiProperty({ type: String, format: 'uuid' })
  receipt_id!: string;

  @ApiProperty({ type: String, format: 'uuid' })
  intent_id!: string;

  @ApiProperty({
    type: String,
    description: 'registered, waitlisted or expired',
  })
  state!: string;

  @ApiProperty({ type: String, format: 'uuid' })
  event_id!: string;

  @ApiProperty({ type: 'integer' })
  event_version!: number;

  @ApiProperty({ type: String, format: 'date-time' })
  received_at_utc!: Date;

  @ApiProperty({ type: String, description: 'School-local wall clock' })
  received_local!: string;

  @ApiProperty({ type: String })
  timezone_calendar_version!: string;

  @ApiProperty({ type: String })
  source!: string;

  @ApiProperty({ type: [String], format: 'uuid' })
  guest_ids!: string[];
}

/** validateEventLocation: the validated school-venue reference. */
export class AlumniEventModelLocationRefResponseDto {
  @ApiProperty({ type: String, format: 'uuid' })
  location_ref_id!: string;

  @ApiProperty({ type: String, description: 'SCHOOL_VENUE' })
  kind!: string;
}

/** One restricted-partition basis row (id, basis, created_at). */
export class AlumniEventModelAccommodationBasisItemResponseDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, description: 'Protected accommodation basis' })
  basis!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: Date;
}

/** readAccommodationBasis: newest first, at most 20 rows. */
export class AlumniEventModelAccommodationBasisResponseDto {
  @ApiProperty({ type: String, format: 'uuid' })
  reservation_id!: string;

  @ApiProperty({ type: [AlumniEventModelAccommodationBasisItemResponseDto] })
  items!: AlumniEventModelAccommodationBasisItemResponseDto[];
}

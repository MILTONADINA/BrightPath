import { IsIn, IsISO8601, IsUUID, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

/**
 * US-23.4 (FR-019): reserve one copy or one licence allocation. The expiry is an
 * explicit instant chosen by the caller and checked against the clock by the
 * service; no default expiry is applied here.
 */
export class ReserveAllocationDto {
  @ApiProperty({ description: 'Allocation kind', enum: ['copy', 'licence'] })
  @IsIn(['copy', 'licence'])
  resource_kind!: 'copy' | 'licence';

  @ApiProperty({
    description: 'Physical copy or digital licence to reserve',
    format: 'uuid',
  })
  @IsUUID()
  resource_id!: string;

  @ApiProperty({
    description: 'Borrower (student or staff) ID',
    format: 'uuid',
  })
  @IsUUID()
  borrower_id!: string;

  @ApiProperty({ description: 'Borrower type', enum: ['student', 'staff'] })
  @IsIn(['student', 'staff'])
  borrower_type!: 'student' | 'staff';

  @ApiProperty({
    description: 'Instant after which the reservation expires (ISO 8601, UTC)',
    example: '2026-11-17T23:59:59Z',
  })
  @IsISO8601({ strict: true })
  @MaxLength(40)
  expires_at!: string;

  @ApiProperty({
    description: 'Client intent ID (FR-003); a retry reuses this value',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;
}

/** US-23.4: cancelling a reservation takes its own intent (FR-003). */
export class CancelAllocationDto {
  @ApiProperty({
    description: 'Client intent ID (FR-003); a retry reuses this value',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;
}

import { IsIn, IsInt, IsUUID, Max, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

/**
 * US-23.4 (FR-019): reserve one copy or one licence allocation. The caller
 * supplies no expiry: it is derived from the school's published reservation
 * policy (LB-07), and a body carrying `expires_at` is refused by the
 * whitelist.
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

/** US-23.4 / LB-07: publish the next reservation hold policy version of a school. */
export class LibraryReservationPolicyPublishDto {
  @ApiProperty({ description: 'School the policy governs', format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({
    description: 'Hours a reservation is held before it expires',
    minimum: 1,
    maximum: 8760,
  })
  @IsInt()
  @Min(1)
  @Max(8760)
  hold_hours!: number;

  @ApiProperty({
    description: 'Client intent ID (FR-003); a retry reuses this value',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;
}

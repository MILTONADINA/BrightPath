import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

/** POST /sync/leases/:leaseId/renew path (US-57.1, FR-003). */
export class SyncLeaseRenewParamsDto {
  @ApiProperty({ format: 'uuid', description: 'Server-issued lease id' })
  @IsUUID('all')
  leaseId!: string;
}

/**
 * Renewal body. Principal and tenant come from the verified session; the
 * school is the partition's leaf. No expiry or clock is accepted: the server
 * derives the new monotonic expiry from its own clock.
 */
export class SyncLeaseRenewDto {
  @ApiProperty({ format: 'uuid', description: 'Stable client intent identity' })
  @IsUUID('all')
  intent_id!: string;

  @ApiProperty({ format: 'uuid', description: 'School leaf of the partition' })
  @IsUUID('all')
  school_id!: string;
}

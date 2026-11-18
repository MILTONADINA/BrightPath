import { ApiProperty } from '@nestjs/swagger';

/** Result of one scheduled offer-expiry sweep (BP-APPLICATION-EXPIRE-001). */
export class AdmissionsExpiryCronResultDto {
  @ApiProperty({ minimum: 0, description: 'Due offers examined.' })
  examined!: number;

  @ApiProperty({ minimum: 0, description: 'Offers moved to expired.' })
  expired!: number;
}

/** Result of one scheduled admissions notice relay sweep. */
export class AdmissionsOutboxRelayCronResultDto {
  @ApiProperty({ minimum: 0, description: 'Outbox rows examined.' })
  examined!: number;

  @ApiProperty({ minimum: 0 })
  delivered!: number;

  @ApiProperty({ minimum: 0 })
  failed!: number;

  @ApiProperty({
    minimum: 0,
    description: 'Deliveries whose outcome the channel could not confirm.',
  })
  indeterminate!: number;

  @ApiProperty({ minimum: 0 })
  skipped!: number;
}

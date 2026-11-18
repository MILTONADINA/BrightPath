import { ApiProperty } from '@nestjs/swagger';

/** One aggregate communication signal (FR-026 AC-011); never a tenant or content value. */
export class CommSignalReadingItemDto {
  @ApiProperty() id!: string;
  @ApiProperty({ enum: ['page', 'ticket'] }) severity!: 'page' | 'ticket';
  @ApiProperty({ enum: ['ok', 'firing', 'unknown'] })
  status!: 'ok' | 'firing' | 'unknown';
  @ApiProperty({ type: Number, nullable: true }) value!: number | null;
  @ApiProperty() threshold!: number;
  @ApiProperty({ enum: ['seconds', 'school_days'] })
  unit!: 'seconds' | 'school_days';
  @ApiProperty() owner!: string;
  @ApiProperty() runbook!: string;
  @ApiProperty({ enum: [true] }) provisional!: true;
}

/** 200 response of GET /internal/cron/comm-outbox: one bounded drain pass. */
export class CommOutboxDrainResultDto {
  @ApiProperty() claimed!: number;
  @ApiProperty() accepted!: number;
  @ApiProperty() suppressed!: number;
  @ApiProperty() deferred!: number;
  @ApiProperty() failed!: number;
  @ApiProperty() indeterminate!: number;
  @ApiProperty() lostLease!: number;
  @ApiProperty() providerConfigured!: boolean;
}

/** 200 response of GET /communication/recipient-links/dispatchable. */
export class RecipientLinkDispatchableResponseDto {
  @ApiProperty() dispatchable!: boolean;
}

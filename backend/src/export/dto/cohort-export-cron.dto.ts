import { ApiProperty } from '@nestjs/swagger';
import type { CohortExportWorkerSummary } from '../cohort-export-worker.helper';

/**
 * Internal cron answer (feature 52 FR-004..FR-009): `ok` plus the bounded
 * worker pass counters. The controller is excluded from the public OpenAPI.
 */
export class CohortExportCronRunResultDto implements Required<CohortExportWorkerSummary> {
  @ApiProperty({ enum: [true] }) ok!: true;
  @ApiProperty({ description: 'Jobs claimed in this pass (at most 100)' })
  scanned!: number;
  @ApiProperty() ready!: number;
  @ApiProperty() verified!: number;
  @ApiProperty() issued!: number;
  @ApiProperty() partial!: number;
  @ApiProperty() failed!: number;
  @ApiProperty() timed_out!: number;
  @ApiProperty() in_flight!: number;
  @ApiProperty() errored!: number;
  @ApiProperty() deferred!: number;
  @ApiProperty({
    description: 'Official documents stuck before issue (FR-009 age signal)',
  })
  issuance_stuck!: number;
}

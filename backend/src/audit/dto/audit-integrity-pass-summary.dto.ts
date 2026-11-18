import { ApiProperty } from '@nestjs/swagger';

/** 200 response of GET /internal/cron/audit-integrity (FR-008 detection pass). */
export class AuditIntegrityPassSummaryDto {
  @ApiProperty({ enum: [true] }) ok!: true;
  @ApiProperty({ enum: ['ACQUIRED', 'HELD_ELSEWHERE'] })
  lease!: 'ACQUIRED' | 'HELD_ELSEWHERE';
  @ApiProperty() scopes!: number;
  @ApiProperty() sealed!: number;
  @ApiProperty() checkpoints_written!: number;
  @ApiProperty() verified!: number;
  @ApiProperty() audit_integrity_break_total!: number;
  @ApiProperty() errors!: number;
  @ApiProperty() stale_checkpoints!: number;
  @ApiProperty({ type: Number, nullable: true })
  max_checkpoint_age_seconds!: number | null;
}

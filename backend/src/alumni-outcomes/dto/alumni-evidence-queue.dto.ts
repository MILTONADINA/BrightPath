import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

export class AlumniEvidenceQueueQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ format: 'uuid', description: 'Last id seen' })
  @IsOptional()
  @IsUUID()
  after?: string;
}

export class PendingEvidenceSubmissionView {
  @ApiProperty() submission_id!: string;
  @ApiProperty() subject_key!: string;
  @ApiProperty() policy_version_ref!: string;
  @ApiProperty() reason!: string;
  @ApiProperty() submitted_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) snapshot_at!: Date;
  @ApiProperty({ type: String, format: 'date-time' }) expires_at!: Date;
}

export class PendingEvidenceSubmissionPageView {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [PendingEvidenceSubmissionView], maxItems: 100 })
  data!: PendingEvidenceSubmissionView[];
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
}

export class VerifiedEvidenceReceiptView {
  @ApiProperty() receipt_id!: string;
  @ApiProperty({ type: String, format: 'date-time' }) snapshot_at!: Date;
  @ApiProperty({ type: String, format: 'date-time' }) expires_at!: Date;
  @ApiProperty() policy_version_ref!: string;
  @ApiProperty() reason!: string;
  @ApiProperty() submitted!: boolean;
}

export class VerifiedEvidenceReceiptPageView {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [VerifiedEvidenceReceiptView], maxItems: 100 })
  data!: VerifiedEvidenceReceiptView[];
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
}

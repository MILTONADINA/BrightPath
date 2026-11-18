import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Matches, Max, Min } from 'class-validator';

/**
 * Feature 74 list reads behind the "Exports and submissions" view. Keyset
 * pages: default 25, at most 100, newest first. The cursor is
 * `<created_at ISO>~<id>` of the last row of the previous page.
 */
export const PROVIDER_DATA_EXCHANGE_CURSOR =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?Z~[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export class ProviderDataExchangeListQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    description: 'Opaque keyset cursor from next_cursor',
    example: '2026-11-10T12:00:00.000Z~6f1c2b9e-1d2a-4c3b-9e8f-0a1b2c3d4e5f',
  })
  @IsOptional()
  @Matches(PROVIDER_DATA_EXCHANGE_CURSOR)
  cursor?: string;
}

export class ProviderDataExchangeRecipientViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() display_name!: string;
  @ApiProperty({ enum: ['email', 'sftp', 'api', 'manual_upload'] })
  channel!: string;
  @ApiProperty({ type: [String] }) purposes!: string[];
  @ApiProperty({ enum: ['pending', 'verified', 'revoked'] })
  verification_state!: string;
  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  verified_at!: string | null;
  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  expires_at!: string | null;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
}

export class ProviderDataExchangeSubmissionSummaryDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() connection!: string;
  @ApiProperty() schema_version!: string;
  @ApiProperty() purpose!: string;
  @ApiProperty({ enum: ['refused', 'pending', 'sent', 'indeterminate'] })
  status!: string;
  @ApiProperty({ nullable: true, type: String }) refusal_code!: string | null;
  @ApiProperty() record_count!: number;
  @ApiProperty() accepted_count!: number;
  @ApiProperty() is_partial!: boolean;
  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  corrects_submission_id!: string | null;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
}

export class ProviderDataExchangeExportSnapshotViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid', description: 'Client intent of the snapshot' })
  intent_id!: string;
  @ApiProperty({ enum: ['students', 'staff'] }) dataset!: string;
  @ApiProperty() purpose!: string;
  @ApiProperty({ format: 'uuid' }) recipient_id!: string;
  @ApiProperty({ type: [String] }) columns!: string[];
  @ApiProperty() row_count!: number;
  @ApiProperty() is_partial!: boolean;
  @ApiProperty({ nullable: true, type: String }) partial_reason!: string | null;
  @ApiProperty({
    nullable: true,
    type: String,
    example: 'EXPORT.RESULT.PARTIAL',
  })
  completeness_code!: string | null;
  @ApiProperty({ format: 'date-time' }) expires_at!: string;
  @ApiProperty({ format: 'date-time' }) acknowledged_at!: string;
  @ApiProperty({ format: 'date-time', description: 'Snapshot time' })
  created_at!: string;
}

export class ProviderDataExchangeRecipientPageDto {
  @ApiProperty({ type: [ProviderDataExchangeRecipientViewDto] })
  items!: ProviderDataExchangeRecipientViewDto[];
  @ApiProperty({ nullable: true, type: String }) next_cursor!: string | null;
}

export class ProviderDataExchangeSubmissionPageDto {
  @ApiProperty({ type: [ProviderDataExchangeSubmissionSummaryDto] })
  items!: ProviderDataExchangeSubmissionSummaryDto[];
  @ApiProperty({ nullable: true, type: String }) next_cursor!: string | null;
}

export class ProviderDataExchangeExportSnapshotPageDto {
  @ApiProperty({ type: [ProviderDataExchangeExportSnapshotViewDto] })
  items!: ProviderDataExchangeExportSnapshotViewDto[];
  @ApiProperty({ nullable: true, type: String }) next_cursor!: string | null;
}

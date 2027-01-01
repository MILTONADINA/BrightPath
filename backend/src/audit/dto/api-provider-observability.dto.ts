import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { CHAIN_LINK_KINDS } from '../api-provider-observability.helper';

/** Query of GET /audit/operation-evidence (keyset by operation id). */
export class ApiProviderObservabilityEvidenceQueryDto {
  @ApiPropertyOptional({
    description: 'Return operations after this operation id',
  })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  @Matches(/^[A-Za-z0-9_.:-]+$/)
  after?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class ApiProviderObservabilityOperationVerdictDto {
  @ApiProperty() operation_id!: string;
  @ApiProperty({ enum: ['accepted', 'incomplete'] }) acceptance!: string;
  @ApiProperty({ enum: ['complete', 'incomplete'] }) completion!: string;
  @ApiProperty({
    description: `Status per chain link (${CHAIN_LINK_KINDS.join(', ')})`,
    type: 'object',
    additionalProperties: {
      type: 'string',
      enum: ['present', 'missing', 'stale'],
    },
  })
  links!: Record<string, string>;
  @ApiProperty({
    type: 'object',
    additionalProperties: {
      type: 'string',
      enum: ['present', 'missing', 'stale'],
    },
  })
  evidence!: Record<string, string>;
  @ApiProperty({ type: [String] }) reasons!: string[];
}

export class ApiProviderObservabilityEvidencePageDto {
  @ApiProperty({ type: [ApiProviderObservabilityOperationVerdictDto] })
  data!: ApiProviderObservabilityOperationVerdictDto[];
  @ApiPropertyOptional({ type: String, nullable: true }) next_cursor!:
    string | null;
  @ApiProperty({
    description: 'False when no current artifact binding is configured',
  })
  artifact_bound!: boolean;
  @ApiProperty({
    enum: [false],
    description: 'The evaluator never approves or enables',
  })
  activates!: false;
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
}

export class ApiProviderObservabilitySignalSeriesDto {
  @ApiProperty() name!: string;
  @ApiProperty({ type: 'object', additionalProperties: { type: 'string' } })
  labels!: Record<string, string>;
  @ApiProperty() count!: number;
  @ApiProperty() sum!: number;
  @ApiProperty() max!: number;
  @ApiProperty() owner!: string;
  @ApiProperty() runbook!: string;
}

export class ApiProviderObservabilitySignalSnapshotDto {
  @ApiProperty({ type: [ApiProviderObservabilitySignalSeriesDto] })
  signals!: ApiProviderObservabilitySignalSeriesDto[];
  @ApiProperty() refused_total!: number;
  @ApiProperty({ enum: ['approved', 'provisional'] })
  budget_config_status!: string;
  @ApiProperty() budget_config_version!: string;
}

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import {
  CHAIN_LINK_KINDS,
  EVIDENCE_KINDS,
  type ChainLinkKind,
  type EvidenceKind,
} from '../api-provider-observability.helper';
import { ApiProviderObservabilityOperationVerdictDto } from '../dto/api-provider-observability.dto';

const OPERATION_ID = /^[A-Za-z0-9_.:-]+$/;

export class OperatorEvidenceCatalogueQueryDto {
  @ApiPropertyOptional({
    description: 'Return operations after this operation id',
  })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  @Matches(OPERATION_ID)
  after?: string;

  @ApiPropertyOptional({ description: 'Part of an operation id' })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  @Matches(OPERATION_ID)
  search?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class OperatorEvidenceCataloguePageDto {
  @ApiProperty({ type: [String] }) data!: string[];
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
}

export class OperatorEvidenceRecordsQueryDto {
  @ApiProperty()
  @IsString()
  @MaxLength(160)
  @Matches(OPERATION_ID)
  operation_id!: string;
}

export class OperatorEvidenceRecordView {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ enum: CHAIN_LINK_KINDS }) link_kind!: string;
  @ApiProperty({ type: String, nullable: true, enum: EVIDENCE_KINDS })
  evidence_kind!: string | null;
  @ApiProperty() result_digest!: string;
  @ApiProperty() recorded_at!: string;
  @ApiProperty({ description: 'Recorded for the running build' })
  current_build!: boolean;
}

export class OperatorEvidenceRecordsDto {
  @ApiProperty() operation_id!: string;
  @ApiProperty({
    description: 'False when the running build names no commit',
  })
  build_identified!: boolean;
  @ApiProperty({ type: ApiProviderObservabilityOperationVerdictDto })
  verdict!: ApiProviderObservabilityOperationVerdictDto;
  @ApiProperty({ type: [OperatorEvidenceRecordView] })
  records!: OperatorEvidenceRecordView[];
}

export class RecordOperatorEvidenceDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('4')
  intent_id!: string;

  @ApiProperty()
  @IsString()
  @MaxLength(160)
  @Matches(OPERATION_ID)
  operation_id!: string;

  @ApiProperty({ enum: CHAIN_LINK_KINDS })
  @IsIn(CHAIN_LINK_KINDS)
  link_kind!: ChainLinkKind;

  @ApiPropertyOptional({
    enum: EVIDENCE_KINDS,
    description: 'Required for link_kind evidence, refused otherwise',
  })
  @ValidateIf(
    (dto: RecordOperatorEvidenceDto) =>
      dto.link_kind === 'evidence' || dto.evidence_kind !== undefined,
  )
  @IsIn(EVIDENCE_KINDS)
  evidence_kind?: EvidenceKind;

  @ApiProperty({ description: 'SHA-256 of the result, lowercase hex' })
  @Matches(/^[0-9a-f]{64}$/)
  result_digest!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'The current record this one supersedes',
  })
  @IsOptional()
  @IsUUID('4')
  supersedes_id?: string;
}

export class OperatorEvidenceRecordedDto {
  @ApiProperty({ type: OperatorEvidenceRecordView })
  record!: OperatorEvidenceRecordView;
  @ApiProperty() replayed!: boolean;
}

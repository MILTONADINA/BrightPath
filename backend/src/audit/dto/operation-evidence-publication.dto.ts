import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsUUID,
  Matches,
  Max,
  Min,
} from 'class-validator';
import {
  CHAIN_LINK_KINDS,
  EVIDENCE_KINDS,
  type ChainLinkKind,
  type EvidenceKind,
} from '../api-provider-observability.helper';

/** Opaque references only: never a URL, free text or a payload. */
const REFERENCE = /^[a-zA-Z][a-zA-Z0-9_.:-]{0,159}$/;

export class OperationEvidencePublishDto {
  @ApiProperty({ format: 'uuid', description: 'Client id; the intent_id' })
  @IsUUID()
  id!: string;

  @ApiProperty()
  @Matches(REFERENCE)
  operation_id!: string;

  @ApiProperty({ enum: CHAIN_LINK_KINDS })
  @IsIn(CHAIN_LINK_KINDS)
  link_kind!: ChainLinkKind;

  @ApiPropertyOptional({ enum: EVIDENCE_KINDS })
  @IsOptional()
  @IsIn(EVIDENCE_KINDS)
  evidence_kind?: EvidenceKind;

  @ApiProperty({ enum: EVIDENCE_KINDS, isArray: true })
  @IsArray()
  @ArrayMaxSize(EVIDENCE_KINDS.length)
  @ArrayUnique()
  @IsIn(EVIDENCE_KINDS, { each: true })
  declared_evidence_kinds!: EvidenceKind[];

  @ApiProperty()
  @Matches(REFERENCE)
  reference!: string;

  @ApiProperty({ pattern: '^[0-9a-f]{64}$' })
  @Matches(/^[0-9a-f]{64}$/)
  artifact_digest!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  producer_id!: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  supersedes_id?: string;

  @ApiProperty()
  @Matches(REFERENCE)
  reason_reference!: string;

  @ApiProperty()
  @Matches(REFERENCE)
  provenance_reference!: string;

  @ApiProperty({ format: 'date-time' })
  @IsISO8601({ strict: true })
  effective_from!: string;

  @ApiProperty({ format: 'date-time' })
  @IsISO8601({ strict: true })
  effective_to!: string;
}

export class OperationEvidencePublicationQueryDto {
  @ApiPropertyOptional({ default: 25, minimum: 1, maximum: 100 })
  @IsOptional()
  @Transform(({ value }) => Number.parseInt(String(value), 10))
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ format: 'uuid', description: 'Prior next_cursor' })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}

export class OperationEvidencePublicationView {
  @ApiProperty() id!: string;
  @ApiProperty({ enum: ['passed', 'failed', 'invalid'] }) result!: string;
  @ApiProperty() collector_id!: string;
  @ApiProperty() producer_id!: string;
  @ApiProperty({ type: String, nullable: true }) supersedes_id!: string | null;
  @ApiProperty() reason_reference!: string;
  @ApiProperty() provenance_reference!: string;
  @ApiProperty() effective_from!: Date;
  @ApiProperty() effective_to!: Date;
}

export class OperationEvidencePublished {
  @ApiProperty({ type: OperationEvidencePublicationView })
  publication!: OperationEvidencePublicationView;
  @ApiProperty() replayed!: boolean;
}

export class OperationEvidencePublicationPage {
  @ApiProperty({ type: [OperationEvidencePublicationView] })
  data!: OperationEvidencePublicationView[];
  @ApiProperty() has_more!: boolean;
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
}

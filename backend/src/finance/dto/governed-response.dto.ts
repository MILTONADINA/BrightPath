import { ApiProperty } from '@nestjs/swagger';
import { FinancePageMetaDto } from './finance-page-response.dto';

/** Feature 19 FR-031/FR-032/FR-035: the response allow-lists. */
const freeObject = { type: 'object', additionalProperties: true } as const;
/** INV-VERIFY-202: each draft page reads the live rows by keyset. */
const livePaging = { enum: ['LIVE_KEYSET'] };

export class GovernedProcurementDraftResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty() kind!: string;
  @ApiProperty({ format: 'uuid' }) record_id!: string;
  @ApiProperty() event_kind!: string;
  @ApiProperty(freeObject) content!: Record<string, unknown>;
  @ApiProperty({ type: String, nullable: true }) currency!: string | null;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Exact decimal text',
  })
  total_amount!: string | null;
  @ApiProperty({ format: 'uuid' }) created_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
}

export class GovernedProcurementVersionResponseDto extends GovernedProcurementDraftResponseDto {
  @ApiProperty() version!: number;
  @ApiProperty({ format: 'uuid' }) draft_id!: string;
  @ApiProperty({ type: String, nullable: true }) supersedes_id!: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) effective_from!: Date;
  @ApiProperty({ format: 'uuid' }) drafted_by!: string;
}

export class GovernedProcurementDraftPageResponseDto {
  @ApiProperty({ type: [GovernedProcurementDraftResponseDto] })
  data!: GovernedProcurementDraftResponseDto[];
  @ApiProperty({ type: FinancePageMetaDto }) meta!: FinancePageMetaDto;
  @ApiProperty(livePaging) pagination!: 'LIVE_KEYSET';
}

export class FinanceGovernanceDraftResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty() family!: string;
  @ApiProperty() subject_ref!: string;
  @ApiProperty(freeObject) content!: Record<string, unknown>;
  @ApiProperty({ format: 'uuid' }) created_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
}

export class FinanceGovernanceVersionResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty() family!: string;
  @ApiProperty() subject_ref!: string;
  @ApiProperty() version!: number;
  @ApiProperty({ format: 'uuid' }) draft_id!: string;
  @ApiProperty({ type: String, nullable: true }) policy_version_id!:
    string | null;
  @ApiProperty({ type: String, nullable: true }) supersedes_id!: string | null;
  @ApiProperty() event_kind!: string;
  @ApiProperty(freeObject) content!: Record<string, unknown>;
  @ApiProperty({ type: String, format: 'date-time' }) effective_from!: Date;
  @ApiProperty({ type: String, format: 'date-time' }) effective_to!: Date;
  @ApiProperty({ type: String, nullable: true }) fund_id!: string | null;
  @ApiProperty({ type: String, nullable: true }) provider_decision_id!:
    string | null;
}

export class FinanceGovernanceDraftPageResponseDto {
  @ApiProperty({ type: [FinanceGovernanceDraftResponseDto] })
  data!: FinanceGovernanceDraftResponseDto[];
  @ApiProperty({ type: FinancePageMetaDto }) meta!: FinancePageMetaDto;
  @ApiProperty(livePaging) pagination!: 'LIVE_KEYSET';
}

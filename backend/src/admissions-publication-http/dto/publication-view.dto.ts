import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';
import { queryInt } from '../../common/dto/query-int.transform';
import { EvidenceProvenanceDto } from './publication-approval.dto';

export class PublicationRecordsQueryDto {
  @ApiPropertyOptional({ type: 'integer', default: 25, maximum: 100 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  @Transform(({ value }) => queryInt(value))
  limit?: number;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}

/** The policy value columns; a family leaves the others null or empty. */
class PolicyValueColumnsDto {
  @ApiPropertyOptional({ nullable: true, type: String })
  deadline_policy_ref?: string | null;

  @ApiPropertyOptional({ nullable: true, type: String })
  terms_version?: string | null;

  @ApiPropertyOptional({ type: [String] })
  allowed_evidence_purposes?: string[];

  @ApiPropertyOptional({ nullable: true, format: 'uuid', type: String })
  programme_id?: string | null;

  @ApiPropertyOptional({ nullable: true, format: 'uuid', type: String })
  period_id?: string | null;

  @ApiPropertyOptional({ nullable: true, type: 'integer' })
  capacity?: number | null;
}

export class PublicationRecordDto extends PolicyValueColumnsDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  organization_id!: string;

  @ApiProperty()
  kind!: string;

  @ApiProperty({ format: 'uuid' })
  authored_by!: string;

  @ApiProperty()
  intent_id!: string;

  @ApiProperty({ format: 'date-time', type: String })
  created_at!: Date;
}

export class PublicationRecordItemDto extends PublicationRecordDto {
  @ApiProperty({ description: 'The caller authored it and cannot publish it' })
  own!: boolean;

  @ApiProperty({
    type: 'integer',
    description: 'Latest published version of this scope: publish on it',
  })
  current_version!: number;
}

export class PublicationRecordsMetaDto {
  @ApiProperty({ type: 'integer' })
  limit!: number;

  @ApiProperty()
  hasMore!: boolean;

  @ApiProperty({ nullable: true, type: String })
  nextCursor!: string | null;
}

export class PublicationRecordsPageDto {
  @ApiProperty({
    format: 'uuid',
    description: "The caller's own naming grant for this family",
  })
  grant_id!: string;

  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: () => [PublicationRecordItemDto], maxItems: 100 })
  data!: PublicationRecordItemDto[];

  @ApiProperty({ type: () => PublicationRecordsMetaDto })
  meta!: PublicationRecordsMetaDto;
}

export class PublishedPolicyVersionDto extends PolicyValueColumnsDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  organization_id!: string;

  @ApiProperty({ type: 'integer' })
  version!: number;

  @ApiProperty({ format: 'uuid' })
  signed_by!: string;

  @ApiProperty({ format: 'uuid' })
  grant_id!: string;

  @ApiProperty()
  signoff_ref!: string;

  @ApiProperty()
  intent_id!: string;

  @ApiProperty()
  reason!: string;

  @ApiProperty({ format: 'date-time', type: String })
  effective_from!: Date;

  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  effective_to!: Date | null;

  @ApiProperty({ type: () => [EvidenceProvenanceDto] })
  evidence_provenance!: EvidenceProvenanceDto[];

  @ApiProperty({ format: 'date-time', type: String })
  created_at!: Date;
}

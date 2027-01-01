import { ApiProperty } from '@nestjs/swagger';

/**
 * A retained offline report read as-of its identity (FR-005). Reading never
 * renews authority and never implies current data.
 */
export class SyncRetainedReportViewDto {
  @ApiProperty({ format: 'uuid' })
  reportId!: string;

  @ApiProperty()
  reportKind!: string;

  @ApiProperty({
    description: 'The as-of identity the report was retained under.',
  })
  asOfIdentity!: string;

  @ApiProperty({ format: 'date-time' })
  asOfObservedAt!: string;

  @ApiProperty({ format: 'date-time' })
  expiresAt!: string;

  @ApiProperty({ enum: ['NOT_RENEWED'] })
  readAuthority!: 'NOT_RENEWED';

  @ApiProperty({ enum: [false] })
  currentDataImplied!: false;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'The rule version stored at keep time; null on older rows.',
  })
  retentionRuleVersion!: number | null;
}

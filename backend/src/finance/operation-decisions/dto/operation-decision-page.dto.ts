import { ApiProperty } from '@nestjs/swagger';

/** One LIVE_KEYSET page of decisions or drafts, at most 100 rows. */
export class OperationDecisionPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: 'array', items: { type: 'object' }, maxItems: 100 })
  items!: object[];

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
}

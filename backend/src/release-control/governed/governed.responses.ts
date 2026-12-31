/** The wire shape of governed records (feature 53 FR-006 projection). */
import { ApiProperty } from '@nestjs/swagger';

export class GovernedViewDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  recordKey!: string;

  @ApiProperty()
  version!: number;

  @ApiProperty({ type: 'object', additionalProperties: true })
  content!: Record<string, unknown>;

  @ApiProperty({ format: 'uuid' })
  draftedBy!: string;

  @ApiProperty({ format: 'date-time' })
  draftedAt!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  publishedBy!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  publishedAt!: string | null;
}

export class GovernedPageDto {
  @ApiProperty({ type: () => [GovernedViewDto] })
  items!: GovernedViewDto[];

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  nextCursor!: string | null;

  /** Cursor over the record id: rows drafted meanwhile may appear anywhere. */
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';
}

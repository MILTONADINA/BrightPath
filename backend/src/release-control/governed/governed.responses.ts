/**
 * The wire shape of governed records (feature 53 FR-006 projection). Each
 * family adds its own typed `content`, and its page states how it pages
 * (INV-VERIFY-202).
 */
import { ApiProperty } from '@nestjs/swagger';

export class GovernedViewDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  recordKey!: string;

  @ApiProperty()
  version!: number;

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
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  nextCursor!: string | null;

  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';
}

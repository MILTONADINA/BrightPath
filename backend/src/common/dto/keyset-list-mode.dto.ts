import { ApiProperty } from '@nestjs/swagger';

/** INV-VERIFY-202: the paging mode a keyset list answers with. */
export const LIVE_KEYSET = 'LIVE_KEYSET' as const;

export class LiveKeysetModeDto {
  @ApiProperty({ enum: [LIVE_KEYSET] })
  pagination!: typeof LIVE_KEYSET;
}

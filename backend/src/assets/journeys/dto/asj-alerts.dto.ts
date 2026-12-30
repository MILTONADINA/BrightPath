import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  LIST_CURSOR_MAX_LENGTH,
  LIST_CURSOR_PATTERN,
  LIST_CURSOR_QUERY_DESCRIPTION,
  LIST_CURSOR_RESPONSE_DESCRIPTION,
} from '../../../common/bound-list-cursor.helper';

export class AssetJourneyAlertsQueryDto {
  @ApiProperty({ format: 'uuid', description: 'School-leaf organization id' })
  @IsUUID()
  organizationId!: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    description: LIST_CURSOR_QUERY_DESCRIPTION,
    maxLength: LIST_CURSOR_MAX_LENGTH,
  })
  @IsOptional()
  @IsString()
  @MaxLength(LIST_CURSOR_MAX_LENGTH)
  @Matches(LIST_CURSOR_PATTERN)
  cursor?: string;
}

export class AssetJourneyAlertRowDto {
  @ApiProperty({ enum: ['LOW_STOCK', 'EXPIRING_SOON'] }) kind!: string;
  @ApiProperty({ type: String, format: 'uuid' }) item_id!: string;
  @ApiProperty({ type: String }) item_name!: string;
  @ApiProperty({ type: String, nullable: true }) unit!: string | null;
  @ApiProperty({
    type: String,
    description: 'Exact decimal serialised as a JSON string',
  })
  quantity!: string;
  @ApiProperty({
    type: String,
    nullable: true,
    description:
      'Effective reorder level (10 when unset) as a decimal string; null for expiry rows',
  })
  reorder_level!: string | null;
  @ApiProperty({ type: String, nullable: true }) lot!: string | null;
  @ApiProperty({
    type: String,
    format: 'date',
    nullable: true,
    description: 'Expiry calendar day; null for low-stock rows',
  })
  expiry!: string | null;
  @ApiProperty({ type: 'integer', nullable: true }) days_to_expiry!:
    number | null;
}

export class AssetJourneyAlertsMetaDto {
  @ApiProperty({
    type: 'integer',
    deprecated: true,
    description: 'Always 1: pages are reached through next_cursor',
  })
  page!: number;
  @ApiProperty({ type: 'integer' }) limit!: number;
  @ApiProperty({ type: 'integer' }) total!: number;
  @ApiProperty({ type: Boolean }) hasMore!: boolean;
  @ApiProperty({
    type: Boolean,
    description: 'True when a source exceeded the per-request scan cap',
  })
  truncated!: boolean;
}

export class AssetJourneyAlertsPageDto {
  @ApiProperty({
    enum: ['LIVE_KEYSET'],
    description:
      'Paging mode (API_DESIGN_SPEC §1): each page reflects current authorized state; no snapshot completeness claim',
  })
  pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [AssetJourneyAlertRowDto] })
  data!: AssetJourneyAlertRowDto[];
  @ApiProperty({
    type: String,
    nullable: true,
    description: LIST_CURSOR_RESPONSE_DESCRIPTION,
  })
  next_cursor!: string | null;
  @ApiProperty({ type: AssetJourneyAlertsMetaDto })
  meta!: AssetJourneyAlertsMetaDto;
}

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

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

  @ApiPropertyOptional({ minimum: 1, maximum: 1000, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1000)
  page?: number;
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
  @ApiProperty({ type: 'integer' }) page!: number;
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
  @ApiProperty({ type: [AssetJourneyAlertRowDto] })
  data!: AssetJourneyAlertRowDto[];
  @ApiProperty({ type: AssetJourneyAlertsMetaDto })
  meta!: AssetJourneyAlertsMetaDto;
}

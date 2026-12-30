import { ApiProperty } from '@nestjs/swagger';
import { AssetJourneyCustodyMetaDto } from './asj-reports-custody.dto';

/**
 * Feature 58 FR-010 stock report response (INV-CONTRACT-023), mirroring
 * `stockReport` / `stockReportRows`. Quantities are exact decimal strings in
 * the row's one unit; units are never summed together.
 */

/** `cohort` of the stock report. */
export class AssetJourneyStockCohortDto {
  @ApiProperty({ type: String, format: 'uuid' }) organizationId!: string;
  @ApiProperty({ type: String, format: 'date-time' }) asOf!: string;
}

/** `completeness` of the stock report. */
export class AssetJourneyStockCompletenessDto {
  @ApiProperty({ description: 'The per-page lot group bound was reached' })
  lotGroupsTruncated!: boolean;
  @ApiProperty({ description: 'The per-page variance bound was reached' })
  variancesTruncated!: boolean;
  @ApiProperty({
    type: [String],
    example: ['expiry_classes'],
    description: 'Stock dimensions with no catalogue yet (not reported)',
  })
  notCatalogued!: string[];
  @ApiProperty({ type: String, example: 'stock_movements.occurred_at' })
  sourceVersion!: string;
}

/** One lot (name and recorded expiry) of an item in one unit. */
export class AssetJourneyStockLotDto {
  @ApiProperty({ type: String, nullable: true }) lot!: string | null;
  @ApiProperty({ type: String, format: 'date', nullable: true })
  expiry!: string | null;
  @ApiProperty({ description: 'Expiry date is before the as-of UTC day' })
  expired!: boolean;
  @ApiProperty({ type: String, description: 'Exact decimal' }) onHand!: string;
  @ApiProperty({ type: String, description: 'Exact decimal' })
  inTransit!: string;
  @ApiProperty({ type: String, description: 'Exact decimal' })
  quarantined!: string;
}

/** Open (uncorrected) count variances of an item in one unit. */
export class AssetJourneyStockOpenVariancesDto {
  @ApiProperty({ type: 'integer' }) count!: number;
  @ApiProperty({ type: String, description: 'Exact decimal' })
  quantity!: string;
}

/** One item in one unit. */
export class AssetJourneyStockRowDto {
  @ApiProperty({ type: String, format: 'uuid' }) itemId!: string;
  @ApiProperty({ type: String }) unit!: string;
  @ApiProperty({ type: String, description: 'Exact decimal' }) onHand!: string;
  @ApiProperty({ type: String, description: 'Exact decimal' })
  inTransit!: string;
  @ApiProperty({ type: String, description: 'Exact decimal' })
  quarantined!: string;
  @ApiProperty({
    type: String,
    description: 'Exact decimal; reservations held at asOf',
  })
  committed!: string;
  @ApiProperty({
    type: String,
    description: 'Exact decimal; onHand - committed',
  })
  available!: string;
  @ApiProperty({ type: [AssetJourneyStockLotDto] })
  lots!: AssetJourneyStockLotDto[];
  @ApiProperty({ type: AssetJourneyStockOpenVariancesDto })
  openVariances!: AssetJourneyStockOpenVariancesDto;
}

/** GET /assets/reports/stock: a keyset page of items (at most 100). */
export class AssetJourneyStockReportDto {
  @ApiProperty({ type: AssetJourneyStockCohortDto })
  cohort!: AssetJourneyStockCohortDto;
  @ApiProperty({ type: AssetJourneyStockCompletenessDto })
  completeness!: AssetJourneyStockCompletenessDto;
  @ApiProperty({ type: [AssetJourneyStockRowDto] })
  data!: AssetJourneyStockRowDto[];
  @ApiProperty({ type: AssetJourneyCustodyMetaDto })
  meta!: AssetJourneyCustodyMetaDto;
}

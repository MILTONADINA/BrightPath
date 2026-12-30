import { ApiProperty } from '@nestjs/swagger';

/** FR-010 custody report response shapes (Swagger only; no identity fields). */
export class AssetJourneyCustodyHolderRefDto {
  @ApiProperty({
    enum: ['staff', 'user'],
    description: 'Reference kind; never a name or contact',
  })
  type!: 'staff' | 'user';

  @ApiProperty({ format: 'uuid' })
  id!: string;
}

export class AssetJourneyCustodyRowDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: ['ACTIVE', 'DISPOSED', 'MISSING', 'OUT_OF_SERVICE'] })
  state!: string;

  @ApiProperty({ type: String, nullable: true })
  location!: string | null;

  @ApiProperty()
  custodyVersion!: number;

  @ApiProperty({ type: AssetJourneyCustodyHolderRefDto, nullable: true })
  holderRef!: AssetJourneyCustodyHolderRefDto | null;

  @ApiProperty({ enum: ['JOURNEY', 'PROJECTION', 'UNKNOWN_AT_AS_OF'] })
  holderSource!: string;

  @ApiProperty({
    type: [String],
    description: 'Missing source values, explicit',
  })
  missing!: string[];
}

export class AssetJourneyCustodyCohortDto {
  @ApiProperty({ format: 'uuid' })
  organizationId!: string;

  @ApiProperty({ format: 'date-time' })
  asOf!: string;

  @ApiProperty()
  total!: number;
}

export class AssetJourneyCustodyCompletenessDto {
  @ApiProperty()
  rowsWithMissingFields!: number;

  @ApiProperty({ example: 'assets.custody_version' })
  sourceVersion!: string;

  @ApiProperty({ example: 'CURRENT_PROJECTION' })
  locationSource!: string;
}

export class AssetJourneyCustodyMetaDto {
  @ApiProperty({ maximum: 100 })
  limit!: number;

  @ApiProperty()
  hasMore!: boolean;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  nextCursor!: string | null;
}

export class AssetJourneyCustodyReportDto {
  @ApiProperty({ type: AssetJourneyCustodyCohortDto })
  cohort!: AssetJourneyCustodyCohortDto;

  @ApiProperty({ type: AssetJourneyCustodyCompletenessDto })
  completeness!: AssetJourneyCustodyCompletenessDto;

  @ApiProperty({ type: [AssetJourneyCustodyRowDto] })
  data!: AssetJourneyCustodyRowDto[];

  @ApiProperty({ type: AssetJourneyCustodyMetaDto })
  meta!: AssetJourneyCustodyMetaDto;
}

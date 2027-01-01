import { ApiProperty } from '@nestjs/swagger';

/** A picked metric definition: what the screen needs to act on it. */
export class AlumniOutcomesMetricOptionDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ description: 'ACTIVE or WITHDRAWN' })
  state!: string;

  @ApiProperty({ description: 'Compare-and-set version' })
  version!: number;

  @ApiProperty()
  kill_switch_engaged!: boolean;
}

export class AlumniOutcomesMetricListPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: [AlumniOutcomesMetricOptionDto] })
  data!: AlumniOutcomesMetricOptionDto[];

  @ApiProperty({ type: String, nullable: true })
  next_cursor!: string | null;
}

/** A picked frozen cohort. Its size is not listed: small cohorts stay hidden. */
export class AlumniOutcomesCohortOptionDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  purpose!: string;

  @ApiProperty({ format: 'date' })
  period_start!: string;

  @ApiProperty({ format: 'date' })
  period_end!: string;

  @ApiProperty()
  graduation_year_from!: number;

  @ApiProperty()
  graduation_year_to!: number;
}

export class AlumniOutcomesCohortListPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: [AlumniOutcomesCohortOptionDto] })
  data!: AlumniOutcomesCohortOptionDto[];

  @ApiProperty({ type: String, nullable: true })
  next_cursor!: string | null;
}

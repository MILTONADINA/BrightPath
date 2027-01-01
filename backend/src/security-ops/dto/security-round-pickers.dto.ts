import { ApiProperty } from '@nestjs/swagger';

export class RoundChoiceView {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() checkpoint!: string;
  @ApiProperty() round_time!: Date;
  @ApiProperty({ description: 'False: no school recorded; not issuable' })
  school_recorded!: boolean;
}

export class RoundChoicePage {
  @ApiProperty({ type: [RoundChoiceView] }) data!: RoundChoiceView[];
  @ApiProperty() has_more!: boolean;
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
}

export class RoundOfficerView {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() name!: string;
}

export class RoundOfficerList {
  @ApiProperty({ type: [RoundOfficerView], maxItems: 100 })
  data!: RoundOfficerView[];
}

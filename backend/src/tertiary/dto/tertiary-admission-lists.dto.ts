import { ApiProperty } from '@nestjs/swagger';

export class TertiaryListedOfferingView {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() title!: string;
  @ApiProperty() programme_ref!: string;
  @ApiProperty() audience!: string;
}

export class TertiaryListedProgrammeView {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() name!: string;
  @ApiProperty() code!: string;
}

export class TertiaryListedApplicantView {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() name!: string;
}

export class TertiaryListedOfferingPage {
  @ApiProperty({ type: [TertiaryListedOfferingView], maxItems: 100 })
  data!: TertiaryListedOfferingView[];
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
}

export class TertiaryListedProgrammePage {
  @ApiProperty({ type: [TertiaryListedProgrammeView], maxItems: 100 })
  data!: TertiaryListedProgrammeView[];
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
}

export class TertiaryListedApplicantPage {
  @ApiProperty({ type: [TertiaryListedApplicantView], maxItems: 100 })
  data!: TertiaryListedApplicantView[];
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
}

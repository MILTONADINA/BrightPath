import { ApiProperty } from '@nestjs/swagger';
import { Matches } from 'class-validator';

/** Feature 55 GR-08: the id alone. No other column comes from a request. */
export class DraftCatalogueEntryDto {
  @ApiProperty()
  @Matches(/^[a-z][a-z0-9_.:-]{0,127}$/)
  catalogueOperationId!: string;
}

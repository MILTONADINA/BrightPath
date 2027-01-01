import { ApiProperty } from '@nestjs/swagger';

/** What a plan builder may know of a published feature: nothing of its history. */
export class BillingCatalogFeatureDto {
  @ApiProperty() key!: string;
  @ApiProperty() name!: string;
  @ApiProperty({ example: '150000', description: 'Integer minor units' })
  price_minor!: string;
  @ApiProperty({ example: 'KES' }) currency!: string;
}

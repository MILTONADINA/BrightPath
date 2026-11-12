import { ApiProperty } from '@nestjs/swagger';

/**
 * FR-001 / FR-003: read-only answer to "can this category carry assets today".
 * `missing` names required policy fields that are not configured; no value is
 * ever defaulted.
 */
export class AssetCategoryPolicyStatusDto {
  @ApiProperty({ format: 'uuid' })
  category_id!: string;

  @ApiProperty({ nullable: true, type: String })
  asset_class_code!: string | null;

  @ApiProperty({ description: 'Whether the asset class is enabled' })
  class_enabled!: boolean;

  @ApiProperty({ type: [String] })
  required_fields!: string[];

  @ApiProperty({ type: [String] })
  missing!: string[];

  @ApiProperty({
    description: 'True only when the class is enabled and nothing is missing',
  })
  operable!: boolean;
}

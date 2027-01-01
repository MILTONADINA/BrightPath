import { ApiProperty } from '@nestjs/swagger';
import {
  IsDateString,
  IsString,
  Length,
  Matches,
  ValidateBy,
} from 'class-validator';
import { PRICING_INTENT_PATTERN } from './price-list.dto';

/** Each entitlement is one named switch, limit or label: nothing nested. */
const IsFlatEntitlements = () =>
  ValidateBy({
    name: 'isFlatEntitlements',
    validator: {
      validate: (value: unknown) =>
        typeof value === 'object' &&
        value !== null &&
        !Array.isArray(value) &&
        Object.values(value).every((item) =>
          ['boolean', 'number', 'string'].includes(typeof item),
        ),
      defaultMessage: () =>
        'entitlements must be an object of booleans, numbers or text',
    },
  });

/** FR-034: terms the drafter states. No price, currency or count is accepted. */
export class SchoolOfferDraftDto {
  @ApiProperty({ description: 'A published plan, picked from the plan list' })
  @IsString()
  @Length(1, 100)
  plan_code!: string;

  @ApiProperty({ format: 'date-time' })
  @IsDateString({ strict: true })
  valid_from!: string;

  @ApiProperty({ format: 'date-time' })
  @IsDateString({ strict: true })
  valid_to!: string;

  @ApiProperty({ format: 'date-time' })
  @IsDateString({ strict: true })
  entitlement_ends_at!: string;

  @ApiProperty()
  @IsString()
  @Length(1, 50)
  tax_code!: string;

  @ApiProperty({ description: 'Decimal rate text below one, e.g. 0.0000' })
  @Matches(/^0(\.\d{1,4})?$/)
  tax_rate!: string;

  @ApiProperty({ type: Object })
  @IsFlatEntitlements()
  entitlements!: Record<string, unknown>;

  @ApiProperty()
  @IsString()
  @Length(3, 200)
  terms_ref!: string;

  @ApiProperty({ description: 'Idempotency key; applied once' })
  @Matches(PRICING_INTENT_PATTERN)
  intent_id!: string;
}

export class SchoolOfferViewDto {
  @ApiProperty({ format: 'uuid' })
  offer_id!: string;

  @ApiProperty()
  offer_key!: string;

  @ApiProperty({ minimum: 1 })
  version!: number;

  @ApiProperty({ enum: ['draft', 'approved', 'retired'] })
  state!: string;

  @ApiProperty({ format: 'uuid' })
  tenant_id!: string;

  @ApiProperty({ format: 'uuid' })
  school_id!: string;

  @ApiProperty()
  country_code!: string;

  @ApiProperty()
  currency!: string;

  @ApiProperty({ description: 'Exact decimal text' })
  price_amount!: string;

  @ApiProperty({ description: 'Exact integer minor units as text' })
  amount_minor!: string;

  @ApiProperty({ enum: ['term', 'month'] })
  billing_period!: string;

  @ApiProperty({ description: 'Whole count as text' })
  active_students!: string;

  @ApiProperty({ format: 'uuid' })
  price_list_version_id!: string;

  @ApiProperty({ format: 'uuid' })
  region_map_version_id!: string;

  @ApiProperty({ format: 'uuid' })
  trial_terms_version_id!: string;
}

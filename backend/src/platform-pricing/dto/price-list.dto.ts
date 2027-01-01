import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  Equals,
  IsArray,
  IsDateString,
  IsDefined,
  IsIn,
  IsInt,
  IsOptional,
  IsUUID,
  Matches,
  Max,
  Min,
  ValidateBy,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

export const PRICING_INTENT_PATTERN = /^[A-Za-z0-9._:-]{1,128}$/;
/** Mirrors platform_pricing_valid_payload: positive minor units as text. */
const MINOR_PATTERN = /^[1-9][0-9]{0,17}$/;
export const PRICING_KINDS = [
  'price_list',
  'region_map',
  'trial_terms',
] as const;

const REGIONS: readonly unknown[] = ['KENYA', 'AFRICA', 'WORLD'];

/** Mirrors platform_pricing_valid_payload: ISO code keys, region values. */
const IsCountryRegionMap = () =>
  ValidateBy({
    name: 'isCountryRegionMap',
    validator: {
      validate: (value: unknown) =>
        typeof value === 'object' &&
        value !== null &&
        !Array.isArray(value) &&
        Object.entries(value).every(
          ([code, region]) =>
            /^[A-Z]{2}$/.test(code) && REGIONS.includes(region),
        ),
      defaultMessage: () =>
        'countries must map two-letter codes to KENYA, AFRICA or WORLD',
    },
  });

export class PriceListRegionPriceDto {
  @ApiProperty({ enum: ['KES', 'USD'] })
  @IsIn(['KES', 'USD'])
  currency!: string;

  @ApiProperty({ enum: ['term', 'month'] })
  @IsIn(['term', 'month'])
  period!: string;

  @ApiProperty({ description: 'Per active student, integer minor units' })
  @Matches(MINOR_PATTERN)
  unit_minor!: string;

  @ApiProperty({ description: 'Minimum per period, integer minor units' })
  @Matches(MINOR_PATTERN)
  minimum_minor!: string;

  @ApiProperty({ enum: [true] })
  @Equals(true)
  prepaid!: boolean;

  @ApiProperty({ enum: [true] })
  @Equals(true)
  all_modules!: boolean;

  @ApiProperty({ enum: ['0'] })
  @Equals('0')
  setup_fee_minor!: string;

  @ApiProperty({ enum: ['at_cost'] })
  @Equals('at_cost')
  sms_pricing!: string;
}

export class PriceListRegionsDto {
  @ApiProperty({ type: PriceListRegionPriceDto })
  @IsDefined()
  @ValidateNested()
  @Type(() => PriceListRegionPriceDto)
  KENYA!: PriceListRegionPriceDto;

  @ApiProperty({ type: PriceListRegionPriceDto })
  @IsDefined()
  @ValidateNested()
  @Type(() => PriceListRegionPriceDto)
  AFRICA!: PriceListRegionPriceDto;

  @ApiProperty({ type: PriceListRegionPriceDto })
  @IsDefined()
  @ValidateNested()
  @Type(() => PriceListRegionPriceDto)
  WORLD!: PriceListRegionPriceDto;
}

export class PriceListTrialTermsDto {
  @ApiProperty({ minimum: 1, maximum: 9999 })
  @IsInt()
  @Min(1)
  @Max(9999)
  length_days!: number;

  @ApiProperty({ minimum: 0, maximum: 999999999 })
  @IsInt()
  @Min(0)
  @Max(999999999)
  sms_allowance!: number;
}

/** FR-031: the payload field that matches `kind` is required. */
export class PriceListDraftDto {
  @ApiProperty({ enum: PRICING_KINDS })
  @IsIn(PRICING_KINDS)
  kind!: (typeof PRICING_KINDS)[number];

  @ApiProperty({ format: 'date-time' })
  @IsDateString({ strict: true })
  effective_at!: string;

  @ApiProperty({ description: 'Idempotency key; applied once' })
  @Matches(PRICING_INTENT_PATTERN)
  intent_id!: string;

  @ApiPropertyOptional({ type: PriceListRegionsDto })
  @ValidateIf(
    (dto: PriceListDraftDto) =>
      dto.kind === 'price_list' || dto.prices !== undefined,
  )
  @IsDefined()
  @ValidateNested()
  @Type(() => PriceListRegionsDto)
  prices?: PriceListRegionsDto;

  @ApiPropertyOptional({
    type: Object,
    description: 'Country code to KENYA, AFRICA or WORLD',
  })
  @ValidateIf(
    (dto: PriceListDraftDto) =>
      dto.kind === 'region_map' || dto.countries !== undefined,
  )
  @IsDefined()
  @IsCountryRegionMap()
  countries?: Record<string, string>;

  @ApiPropertyOptional({ type: PriceListTrialTermsDto })
  @ValidateIf(
    (dto: PriceListDraftDto) =>
      dto.kind === 'trial_terms' || dto.terms !== undefined,
  )
  @IsDefined()
  @ValidateNested()
  @Type(() => PriceListTrialTermsDto)
  terms?: PriceListTrialTermsDto;
}

export class PriceListApproveDto {
  @ApiProperty({ description: 'Idempotency key; applied once' })
  @Matches(PRICING_INTENT_PATTERN)
  intent_id!: string;
}

/** FR-031: a price approval also names what it cancels. */
export class PriceListVersionApproveDto extends PriceListApproveDto {
  @ApiPropertyOptional({
    type: [String],
    format: 'uuid',
    maxItems: 100,
    description:
      'version_id of every scheduled version this approval replaces; refused unless exact',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @IsUUID(undefined, { each: true })
  supersedes_version_ids?: string[];
}

export class PriceListQueryDto {
  @ApiProperty({ enum: PRICING_KINDS })
  @IsIn(PRICING_KINDS)
  kind!: (typeof PRICING_KINDS)[number];

  @ApiPropertyOptional({ default: 25, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ format: 'uuid', description: 'Keyset cursor' })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}

export class PriceListVersionDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: PRICING_KINDS })
  kind!: string;

  @ApiProperty({
    enum: ['draft', 'approved', 'superseded', 'unapproved'],
  })
  state!: string;

  @ApiProperty({ format: 'date-time' })
  effective_at!: string;

  @ApiProperty({ type: Object, description: 'Amounts are decimal text' })
  payload!: object;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  drafted_by!: string | null;

  @ApiProperty({ format: 'date-time' })
  drafted_at!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  approved_by!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  approved_at!: string | null;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  version_id!: string | null;
}

export class PriceListPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: [PriceListVersionDto], maxItems: 100 })
  items!: PriceListVersionDto[];

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
}

export class PriceListInForceDto {
  @ApiProperty({ enum: ['available', 'unavailable'] })
  status!: string;

  @ApiProperty({ type: Object, nullable: true })
  price_list!: object | null;

  @ApiProperty({ type: Object, nullable: true })
  region_map!: object | null;

  @ApiProperty({ type: Object, nullable: true })
  trial_terms!: object | null;
}

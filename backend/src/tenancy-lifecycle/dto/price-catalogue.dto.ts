import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsIn,
  IsISO4217CurrencyCode,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

export const PRICE_CATALOGUE_KINDS = [
  'PARAMETER',
  'ADDON',
  'PRICING_RULE',
] as const;
export type PriceCatalogueKind = (typeof PRICE_CATALOGUE_KINDS)[number];
export const PRICE_CATALOGUE_ACTIONS = ['OFFER', 'RETIRE'] as const;
export type PriceCatalogueAction = (typeof PRICE_CATALOGUE_ACTIONS)[number];

const KEY = /^[a-z][a-z0-9_]{0,63}$/;
const AMOUNT = /^(0|[1-9]\d{0,12})(\.\d{1,2})?$/;
const RATE = /^(0|[1-9]\d{0,4})(\.\d{1,4})?$/;

/** Required where the condition says; checked whenever it is sent at all. */
const requiredWhen = (required: (o: PriceCatalogueDraftDto) => boolean) =>
  ValidateIf(
    (o: PriceCatalogueDraftDto, value: unknown) =>
      value !== undefined || required(o),
  );
const offers = (o: PriceCatalogueDraftDto) => o.action === 'OFFER';

export class PriceCatalogueLineDto {
  @ApiPropertyOptional({ description: 'Institution level' })
  @IsOptional()
  @IsString()
  @Matches(KEY)
  label?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1_000_000_000)
  min_units?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1_000_000_000)
  max_units?: number;

  @ApiPropertyOptional({ example: '8.50' })
  @IsOptional()
  @IsString()
  @Matches(AMOUNT)
  amount?: string;

  @ApiPropertyOptional({ example: '1.2500', description: 'Factor or percent' })
  @IsOptional()
  @IsString()
  @Matches(RATE)
  rate?: string;
}

export class PriceCataloguePublishDto {
  @ApiProperty({ maxLength: 128 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  intent_id!: string;
}

export class PriceCatalogueDraftDto extends PriceCataloguePublishDto {
  @ApiProperty({ enum: PRICE_CATALOGUE_KINDS })
  @IsIn(PRICE_CATALOGUE_KINDS)
  kind!: PriceCatalogueKind;

  @ApiProperty({ enum: PRICE_CATALOGUE_ACTIONS })
  @IsIn(PRICE_CATALOGUE_ACTIONS)
  action!: PriceCatalogueAction;

  @ApiProperty({ maxLength: 64 })
  @IsString()
  @Matches(KEY)
  key!: string;

  @ApiPropertyOptional({ maxLength: 100 })
  @requiredWhen(offers)
  @IsString()
  @Matches(/\S/)
  @MaxLength(100)
  name?: string;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @ApiPropertyOptional({ maxLength: 32, description: 'Parameters only' })
  @requiredWhen((o) => offers(o) && o.kind === 'PARAMETER')
  @IsString()
  @Matches(/\S/)
  @MaxLength(32)
  unit?: string;

  @ApiPropertyOptional({ example: '250.00', description: 'Add-ons only' })
  @requiredWhen((o) => offers(o) && o.kind === 'ADDON')
  @IsString()
  @Matches(AMOUNT)
  price?: string;

  @ApiPropertyOptional({ example: 'KES' })
  @requiredWhen((o) => offers(o) && o.kind !== 'PRICING_RULE')
  @IsISO4217CurrencyCode()
  @Matches(/^[A-Z]{3}$/)
  currency?: string;

  @ApiPropertyOptional({ type: [PriceCatalogueLineDto] })
  @requiredWhen((o) => offers(o) && o.kind !== 'ADDON')
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => PriceCatalogueLineDto)
  lines?: PriceCatalogueLineDto[];

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @Matches(/\S/)
  @MaxLength(500)
  reason!: string;
}

export class PriceCatalogueQueryDto {
  @ApiProperty({ enum: PRICE_CATALOGUE_KINDS })
  @IsIn(PRICE_CATALOGUE_KINDS)
  kind!: PriceCatalogueKind;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class PriceCatalogueVersionDto {
  @ApiProperty({ format: 'uuid', description: 'The draft row' }) id!: string;
  @ApiProperty({ enum: PRICE_CATALOGUE_KINDS }) kind!: PriceCatalogueKind;
  @ApiProperty() key!: string;
  @ApiProperty() version!: number;
  @ApiProperty({ enum: PRICE_CATALOGUE_ACTIONS }) action!: PriceCatalogueAction;
  @ApiProperty() name!: string;
  @ApiProperty({ type: String, nullable: true }) description!: string | null;
  @ApiProperty({ type: String, nullable: true }) unit!: string | null;
  @ApiProperty({ type: String, nullable: true }) price!: string | null;
  @ApiProperty({ type: String, nullable: true }) currency!: string | null;
  @ApiProperty({ type: [PriceCatalogueLineDto] })
  lines!: PriceCatalogueLineDto[];
  @ApiProperty() latest!: boolean;
  @ApiProperty() reason!: string;
  @ApiProperty({ format: 'uuid' }) drafted_by!: string;
  @ApiProperty({ format: 'date-time' }) drafted_at!: Date;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  published_by!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  published_at!: Date | null;
}

export class PriceCataloguePageDto {
  @ApiProperty({ format: 'uuid' }) operator_id!: string;
  @ApiProperty({ type: [PriceCatalogueVersionDto] })
  items!: PriceCatalogueVersionDto[];
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
}

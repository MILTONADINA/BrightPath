import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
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
} from 'class-validator';

export const FEATURE_ACTIONS = ['OFFER', 'RETIRE'] as const;
export type FeatureAction = (typeof FEATURE_ACTIONS)[number];

export class FeaturePublishDto {
  @ApiProperty({ maxLength: 128 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  intent_id!: string;
}

export class FeatureDraftDto extends FeaturePublishDto {
  @ApiProperty({ enum: FEATURE_ACTIONS })
  @IsIn(FEATURE_ACTIONS)
  action!: FeatureAction;

  @ApiProperty({ maxLength: 100 })
  @IsString()
  @Matches(/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$/)
  key!: string;

  @ApiPropertyOptional({
    maxLength: 100,
    description: 'Required to offer; a retirement keeps the published one',
  })
  @ValidateIf((o: FeatureDraftDto, v) => o.action === 'OFFER' || v != null)
  @IsString()
  @Matches(/\S/)
  @MaxLength(100)
  name?: string;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @ApiPropertyOptional({ maxLength: 50 })
  @ValidateIf((o: FeatureDraftDto, v) => o.action === 'OFFER' || v != null)
  @IsString()
  @Matches(/\S/)
  @MaxLength(50)
  kind?: string;

  @ApiPropertyOptional({
    example: '150000',
    description: "Integer in the currency's own smallest unit",
  })
  @ValidateIf(
    (o: FeatureDraftDto) => o.price_minor != null || o.currency != null,
  )
  @IsString()
  @Matches(/^(0|[1-9]\d{0,14})$/)
  price_minor?: string;

  @ApiPropertyOptional({ example: 'KES' })
  @ValidateIf(
    (o: FeatureDraftDto) => o.price_minor != null || o.currency != null,
  )
  @IsISO4217CurrencyCode()
  @Matches(/^[A-Z]{3}$/)
  currency?: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @Matches(/\S/)
  @MaxLength(500)
  reason!: string;
}

export class FeatureQueryDto {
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

export class FeatureVersionDto {
  @ApiProperty({ format: 'uuid', description: 'The draft row' }) id!: string;
  @ApiProperty() key!: string;
  @ApiProperty() version!: number;
  @ApiProperty({ enum: FEATURE_ACTIONS }) action!: FeatureAction;
  @ApiProperty() name!: string;
  @ApiProperty({ type: String, nullable: true }) description!: string | null;
  @ApiProperty() kind!: string;
  @ApiProperty({ type: String, nullable: true }) price_minor!: string | null;
  @ApiProperty({ type: String, nullable: true }) currency!: string | null;
  @ApiProperty() latest!: boolean;
  @ApiProperty() reason!: string;
  @ApiProperty({ format: 'uuid' }) drafted_by!: string;
  @ApiProperty({ format: 'date-time' }) drafted_at!: Date;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  published_by!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  published_at!: Date | null;
}

export class FeatureVersionPageDto {
  @ApiProperty({ format: 'uuid' }) operator_id!: string;
  @ApiProperty({ type: [FeatureVersionDto] }) items!: FeatureVersionDto[];
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
}

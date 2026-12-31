import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

const REGIONS = ['KENYA', 'AFRICA', 'WORLD'] as const;
const CURRENCIES = ['KES', 'USD'] as const;
const PERIODS = ['term', 'month'] as const;

/** One region's approved price, copied from the price list version. */
export class SignupSchoolPriceDto {
  @ApiProperty({ enum: REGIONS })
  @IsIn(REGIONS)
  region!: (typeof REGIONS)[number];
  @ApiProperty({ enum: CURRENCIES })
  @IsIn(CURRENCIES)
  currency!: (typeof CURRENCIES)[number];
  @ApiProperty({ enum: PERIODS })
  @IsIn(PERIODS)
  period!: (typeof PERIODS)[number];
  @ApiProperty({ pattern: '^[0-9]+$', maxLength: 30 })
  @Matches(/^[0-9]+$/)
  @MaxLength(30)
  unit_minor!: string;
  @ApiProperty({ pattern: '^[0-9]+$', maxLength: 30 })
  @Matches(/^[0-9]+$/)
  @MaxLength(30)
  minimum_minor!: string;
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  price_list_version_id!: string;
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  region_map_version_id!: string;
}

export class SignupSchoolOfferDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  school_ref!: string;
  @ApiProperty({ minimum: 1, maximum: 366 })
  @IsInt()
  @Min(1)
  @Max(366)
  trial_days!: number;
  @ApiProperty({ maxLength: 200 })
  @IsString()
  @MaxLength(200)
  trial_terms_ref!: string;
  @ApiProperty({ type: SignupSchoolPriceDto })
  @ValidateNested()
  @Type(() => SignupSchoolPriceDto)
  price!: SignupSchoolPriceDto;
}

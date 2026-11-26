import {
  IsString,
  IsOptional,
  IsEnum,
  IsEmail,
  IsUrl,
  IsIn,
  IsInt,
  Min,
  Max,
  ValidateIf,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsCanonicalCurrencyCode } from '../../common/canonical-currency.decorator';
import {
  INSTITUTION_LEVELS,
  type InstitutionLevel,
} from '../../common/institution-levels';

export enum SetupType {
  STANDALONE = 'standalone',
  GROUP = 'group',
}

export class InitializeOrgDto {
  @ApiProperty({ enum: SetupType, description: 'Type of organization setup' })
  @IsEnum(SetupType)
  setupType!: SetupType;

  // Basics
  @ApiProperty({ description: 'Organization name' })
  @IsString()
  @MaxLength(255)
  orgName!: string;

  @ApiProperty({ description: 'URL-friendly slug for the organization' })
  @IsString()
  @MaxLength(255)
  slug!: string;

  @ApiProperty({ description: 'Country preset identifier', maxLength: 64 })
  @IsString()
  @MaxLength(64)
  countryPresetId!: string;

  @ApiProperty({ description: 'Currency code (e.g. KES, USD)' })
  @IsCanonicalCurrencyCode()
  currency!: string;

  @ApiProperty({
    description: 'Timezone identifier (e.g. Africa/Nairobi)',
    maxLength: 100,
  })
  @IsString()
  @MaxLength(100)
  timezone!: string;

  @ApiProperty({ description: 'Locale code (e.g. en, sw)', maxLength: 35 })
  @IsString()
  @MaxLength(35)
  locale!: string;

  // Contact (Optional)
  @ApiPropertyOptional({ description: 'Physical address', maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  address?: string;

  @ApiPropertyOptional({ description: 'City name' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  city?: string;

  @ApiPropertyOptional({ description: 'Postal / ZIP code' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  postalCode?: string;

  @ApiPropertyOptional({ description: 'Phone number' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone?: string;

  @ApiPropertyOptional({ description: 'Contact email address' })
  @IsOptional()
  @ValidateIf((o: InitializeOrgDto) => o.email !== '')
  @IsEmail()
  email?: string;

  @ApiPropertyOptional({ description: 'Organization website URL' })
  @IsOptional()
  @ValidateIf((o: InitializeOrgDto) => o.website !== '')
  @IsUrl()
  website?: string;

  // School Characteristics (Optional)
  @ApiPropertyOptional({
    description: 'Curriculum type (e.g. CBC, O-Level)',
    maxLength: 100,
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  curriculum?: string;

  @ApiPropertyOptional({
    description:
      'Institution level / school type (pre_primary/primary/secondary/tertiary/k12)',
    maxLength: 50,
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  schoolType?: string;

  @ApiPropertyOptional({
    description:
      'Institution level of the standalone school leaf (schools.level). Omitted leaves it unset, which keeps level-gated school-model operations closed; it is never derived from schoolType.',
    enum: INSTITUTION_LEVELS,
  })
  @IsOptional()
  @IsIn(INSTITUTION_LEVELS)
  institutionLevel?: InstitutionLevel;

  @ApiPropertyOptional({
    description: 'Boarding type',
    enum: ['day', 'boarding', 'mixed'],
  })
  @IsOptional()
  @IsString()
  @IsIn(['day', 'boarding', 'mixed'])
  boardingType?: string; // 'day' | 'boarding' | 'mixed'

  @ApiPropertyOptional({
    description: 'Gender policy',
    enum: ['co-ed', 'boys', 'girls'],
  })
  @IsOptional()
  @IsString()
  @IsIn(['co-ed', 'boys', 'girls'])
  gender?: string; // 'co-ed' | 'boys' | 'girls'

  @ApiPropertyOptional({ description: 'Student capacity', minimum: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100000)
  capacity?: number;

  @ApiPropertyOptional({ description: 'Name of the principal' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  principalName?: string;

  @ApiPropertyOptional({
    description: 'Year the school was established',
    minimum: 1800,
    maximum: 2100,
  })
  @IsOptional()
  // established_year is a Postgres int4 column — bound the range so an absurd
  // value cannot overflow the column or persist a nonsensical year.
  @IsInt()
  @Min(1800)
  @Max(2100)
  establishedYear?: number;
}

import {
  IsString,
  IsOptional,
  IsEnum,
  IsNumber,
  IsEmail,
  IsUrl,
  ValidateIf,
} from 'class-validator';

export enum SetupType {
  STANDALONE = 'standalone',
  GROUP = 'group',
}

export class InitializeOrgDto {
  @IsEnum(SetupType)
  setupType: SetupType;

  // Basics
  @IsString()
  orgName: string;

  @IsString()
  slug: string;

  @IsString()
  countryPresetId: string;

  @IsString()
  currency: string;

  @IsString()
  timezone: string;

  @IsString()
  locale: string;

  // Contact (Optional)
  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsString()
  city?: string;

  @IsOptional()
  @IsString()
  postalCode?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @ValidateIf((o: InitializeOrgDto) => o.email !== '')
  @IsEmail()
  email?: string;

  @IsOptional()
  @ValidateIf((o: InitializeOrgDto) => o.website !== '')
  @IsUrl()
  website?: string;

  // School Characteristics (Optional)
  @IsOptional()
  @IsString()
  curriculum?: string;

  @IsOptional()
  @IsString()
  boardingType?: string; // 'day' | 'boarding' | 'mixed'

  @IsOptional()
  @IsString()
  gender?: string; // 'co-ed' | 'boys' | 'girls'

  @IsOptional()
  @IsNumber()
  capacity?: number;

  @IsOptional()
  @IsString()
  principalName?: string;

  @IsOptional()
  @IsNumber()
  establishedYear?: number;
}

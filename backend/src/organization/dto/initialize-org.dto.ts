import {
  IsString,
  IsOptional,
  IsEnum,
  IsNumber,
  IsEmail,
  IsUrl,
  ValidateIf,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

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

  @ApiProperty({ description: 'Country preset identifier' })
  @IsString()
  countryPresetId!: string;

  @ApiProperty({ description: 'Currency code (e.g. KES, USD)' })
  @IsString()
  @MaxLength(3)
  currency!: string;

  @ApiProperty({ description: 'Timezone identifier (e.g. Africa/Nairobi)' })
  @IsString()
  timezone!: string;

  @ApiProperty({ description: 'Locale code (e.g. en, sw)' })
  @IsString()
  locale!: string;

  // Contact (Optional)
  @ApiPropertyOptional({ description: 'Physical address' })
  @IsOptional()
  @IsString()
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
  @ApiPropertyOptional({ description: 'Curriculum type (e.g. CBC, O-Level)' })
  @IsOptional()
  @IsString()
  curriculum?: string;

  @ApiPropertyOptional({
    description: 'Boarding type',
    enum: ['day', 'boarding', 'mixed'],
  })
  @IsOptional()
  @IsString()
  boardingType?: string; // 'day' | 'boarding' | 'mixed'

  @ApiPropertyOptional({
    description: 'Gender policy',
    enum: ['co-ed', 'boys', 'girls'],
  })
  @IsOptional()
  @IsString()
  gender?: string; // 'co-ed' | 'boys' | 'girls'

  @ApiPropertyOptional({ description: 'Student capacity' })
  @IsOptional()
  @IsNumber()
  capacity?: number;

  @ApiPropertyOptional({ description: 'Name of the principal' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  principalName?: string;

  @ApiPropertyOptional({ description: 'Year the school was established' })
  @IsOptional()
  @IsNumber()
  establishedYear?: number;
}

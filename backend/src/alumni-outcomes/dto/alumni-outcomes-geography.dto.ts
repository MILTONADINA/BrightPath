import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { GEOGRAPHY_LEVELS } from '../alumni-geography.helper';

export class AlumniOutcomesGeographyQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({
    enum: GEOGRAPHY_LEVELS,
    description:
      'CITY and PRECISE are accepted only to be refused with a typed code',
  })
  @IsIn(GEOGRAPHY_LEVELS)
  level!: (typeof GEOGRAPHY_LEVELS)[number];

  @ApiPropertyOptional({
    maxLength: 100,
    description:
      'Precomputed intersecting-filter key (for example an industry); judged by its own size',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  filter_key?: string;
}

export class AlumniOutcomesCreateChapterDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'One intent per chapter creation',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ maxLength: 200 })
  @IsString()
  @Length(1, 200)
  name!: string;

  @ApiProperty({ enum: ['COUNTRY', 'REGION'] })
  @IsIn(['COUNTRY', 'REGION'])
  region_level!: 'COUNTRY' | 'REGION';

  @ApiProperty({
    maxLength: 20,
    description: 'ISO 3166 country or subdivision code',
  })
  @Matches(/^[A-Z]{2}(-[A-Z0-9]{1,3})?$/)
  region_code!: string;

  @ApiProperty({
    description: 'International chapter (outside the school country)',
  })
  @IsBoolean()
  international!: boolean;

  @ApiProperty({ maxLength: 200, description: 'Purpose grant reference' })
  @IsString()
  @Length(1, 200)
  purpose_grant_ref!: string;

  @ApiProperty({ maxLength: 200, description: 'Cohort grant reference' })
  @IsString()
  @Length(1, 200)
  cohort_grant_ref!: string;
}

export class AlumniOutcomesApproveChapterDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ format: 'uuid', description: 'One intent per approval' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    maxLength: 64,
    description: 'Digest of the chapter version the approver reviewed',
  })
  @Matches(/^[0-9a-f]{64}$/)
  reviewed_digest!: string;

  @ApiProperty({
    maxLength: 200,
    description: 'Separate approval record reference',
  })
  @IsString()
  @Length(1, 200)
  approval_ref!: string;
}

export class AlumniOutcomesChapterListQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Keyset cursor (last id)',
  })
  @IsOptional()
  @IsUUID()
  after?: string;
}

import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsString,
  Length,
  Matches,
  ValidateNested,
} from 'class-validator';
import { SLUG_PATTERN } from './cohort-profiles-common.dto';

export const CLAIM_SURFACES = [
  'marketing',
  'pricing',
  'privacy',
  'terms',
  'in_product',
] as const;

export class CohortProfilesClaimTextBlockDto {
  @ApiProperty({ enum: CLAIM_SURFACES })
  @IsIn(CLAIM_SURFACES)
  surface!: (typeof CLAIM_SURFACES)[number];

  @ApiProperty({ description: 'Public text to check', maxLength: 20000 })
  @IsString()
  @Length(1, 20000)
  text!: string;
}

export class CohortProfilesCheckClaimsDto {
  @ApiProperty({
    description: 'Release profile whose latest cells are the reference',
  })
  @IsString()
  @Matches(SLUG_PATTERN)
  profile_key!: string;

  @ApiProperty({ type: [CohortProfilesClaimTextBlockDto], maxItems: 50 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => CohortProfilesClaimTextBlockDto)
  blocks!: CohortProfilesClaimTextBlockDto[];
}

export class CohortProfilesClaimCellDto {
  @ApiProperty() dimension!: string;
  @ApiProperty() subject!: string;
  @ApiProperty() label!: string;
  @ApiProperty({ enum: ['EVIDENCED', 'UNAVAILABLE'] }) status!: string;
}

export class CohortProfilesClaimsProfileRefDto {
  @ApiProperty() profile_key!: string;
  @ApiProperty() version!: number;
}

export class CohortProfilesClaimsViewDto {
  @ApiProperty({ type: CohortProfilesClaimsProfileRefDto, nullable: true })
  profile!: CohortProfilesClaimsProfileRefDto | null;

  @ApiProperty({ type: [CohortProfilesClaimCellDto] })
  cells!: CohortProfilesClaimCellDto[];
}

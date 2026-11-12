import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import {
  REQUESTER_AUTHORITIES,
  RIGHTS_STORES,
  RequesterAuthority,
  RightsStore,
} from '../rights-case-policy.helper';

export const PRIVACY_DECISIONS = ['GRANTED', 'PARTIAL', 'DENIED'] as const;
export type PrivacyDecision = (typeof PRIVACY_DECISIONS)[number];

export class PrivacyVersionedDto {
  @ApiProperty({
    maximum: 2147483647,
    minimum: 1,
    description: 'Case version read by the handler (compare-and-set)',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  expected_version!: number;
}

export class PrivacyVerifyRightsCaseDto extends PrivacyVersionedDto {
  @ApiProperty({ enum: REQUESTER_AUTHORITIES })
  @IsIn(REQUESTER_AUTHORITIES)
  requester_authority!: RequesterAuthority;

  @ApiProperty({
    format: 'uuid',
    description: 'Resolved subject (user or learner) in this tenant',
  })
  @IsUUID()
  subject_ref!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Requester principal, when one exists',
  })
  @IsOptional()
  @IsUUID()
  requester_ref?: string;

  @ApiPropertyOptional({
    maxLength: 200,
    description: 'Reference to identity and authority evidence held offline',
  })
  @IsOptional()
  @IsString()
  @Length(1, 200)
  authority_evidence_ref?: string;
}

export class PrivacyErasureHoldDto {
  @ApiProperty({ enum: RIGHTS_STORES })
  @IsIn(RIGHTS_STORES)
  store!: RightsStore;

  @ApiProperty({
    maxLength: 200,
    description: 'Retention authority or legal-hold basis reference',
  })
  @IsString()
  @Length(1, 200)
  basis_ref!: string;
}

export class PrivacyDecideRightsCaseDto extends PrivacyVersionedDto {
  @ApiProperty({ enum: PRIVACY_DECISIONS })
  @IsIn(PRIVACY_DECISIONS)
  decision!: PrivacyDecision;

  @ApiProperty({ maxLength: 2000 })
  @IsString()
  @Length(1, 2000)
  reason!: string;

  @ApiPropertyOptional({
    enum: RIGHTS_STORES,
    isArray: true,
    description:
      'Stores to fulfil for non-erasure cases (erasure always plans every store)',
  })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(RIGHTS_STORES.length)
  @IsIn(RIGHTS_STORES, { each: true })
  stores?: RightsStore[];

  @ApiPropertyOptional({
    type: [PrivacyErasureHoldDto],
    description: 'Erasure: stores excepted with their basis',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(RIGHTS_STORES.length)
  @ValidateNested({ each: true })
  @Type(() => PrivacyErasureHoldDto)
  holds?: PrivacyErasureHoldDto[];
}

export class PrivacyAppealRightsCaseDto extends PrivacyVersionedDto {
  @ApiProperty({ maxLength: 2000 })
  @IsString()
  @Length(1, 2000)
  reason!: string;
}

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
import { RIGHTS_CASE_INTAKE_CHANNELS } from './privacy-rights-case.dto';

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

/**
 * A rights case as a handler sees it (RIGHTS_CASE_VIEW_SELECT): never the
 * subject digest, dedupe key or intent id.
 */
export class PrivacyRightsCaseViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  organization_id!: string | null;
  @ApiProperty({
    enum: [
      'ACCESS',
      'PORTABILITY',
      'CORRECTION',
      'RESTRICTION',
      'OBJECTION',
      'ERASURE',
    ],
  })
  case_type!: string;
  @ApiProperty({
    enum: [
      'RECEIVED',
      'IDENTITY_VERIFIED',
      'DECIDED',
      'FULFILLING',
      'CLOSED',
      'APPEALED',
    ],
  })
  status!: string;
  @ApiProperty({ enum: [...RIGHTS_CASE_INTAKE_CHANNELS] })
  intake_channel!: string;
  @ApiProperty({
    enum: [
      'SUBJECT',
      'REPRESENTATIVE',
      'CONTROLLER_INSTRUCTION',
      'UNRELATED',
      'UNVERIFIED',
    ],
  })
  requester_authority!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  subject_ref!: string | null;
  @ApiProperty({ type: String, nullable: true, description: 'Reason the subject gave at intake (self-service)' }) // prettier-ignore
  intake_reason!: string | null;
  @ApiProperty({ type: String, nullable: true })
  jurisdiction_policy_version!: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) intake_at!: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  identity_verified_at!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  clock_origin_at!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  deadline_at!: string | null;
  @ApiProperty({ type: String, enum: [...PRIVACY_DECISIONS], nullable: true })
  decision!: string | null;
  @ApiProperty({ type: String, nullable: true }) decision_reason!:
    string | null;
  @ApiProperty({ type: String, nullable: true }) appeal_reason!: string | null;
  @ApiProperty() version!: number;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
  @ApiProperty({ type: String, format: 'date-time' }) updated_at!: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  closed_at!: string | null;
}

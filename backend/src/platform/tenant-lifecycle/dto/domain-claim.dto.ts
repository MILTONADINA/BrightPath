import { ApiProperty } from '@nestjs/swagger';
import { IsFQDN, IsString, Length, Matches, MaxLength } from 'class-validator';
import { LIFECYCLE_INTENT_PATTERN } from './slug-claim.dto';

export const TENANT_DOMAIN_CLAIM_STATES = [
  'pending',
  'verified',
  'removed',
] as const;
export type TenantDomainClaimState =
  (typeof TENANT_DOMAIN_CLAIM_STATES)[number];

/** Lower-case ASCII host only; IDN/punycode needs a reviewed policy first. */
const LOWER_HOST = /^(?!.*xn--)[a-z0-9.-]+$/;
const CHALLENGE_REF = /^[A-Za-z0-9._:-]{8,256}$/;

/** BP-TENANT-DOMAIN-VERIFY-001: open a domain claim and request a provider challenge. */
export class TenancyLifecycleRequestDomainClaimDto {
  @ApiProperty({ maxLength: 253, example: 'school.example.org' })
  @IsFQDN({
    require_tld: true,
    allow_underscores: false,
    allow_trailing_dot: false,
  })
  @Matches(LOWER_HOST)
  @MaxLength(253)
  domain!: string;

  @ApiProperty({ description: 'Stable client intent id (1-128 chars)' })
  @Matches(LIFECYCLE_INTENT_PATTERN)
  intent_id!: string;
}

/** Verify against the exact outstanding provider challenge. */
export class TenancyLifecycleVerifyDomainDto {
  @ApiProperty({
    description: 'The outstanding challenge reference issued for this claim',
  })
  @Matches(CHALLENGE_REF)
  challenge_ref!: string;

  @ApiProperty({ description: 'Stable client intent id (1-128 chars)' })
  @Matches(LIFECYCLE_INTENT_PATTERN)
  intent_id!: string;
}

/** Rotate the outstanding challenge of a pending claim. */
export class TenancyLifecycleRotateDomainDto {
  @ApiProperty({ description: 'Stable client intent id (1-128 chars)' })
  @Matches(LIFECYCLE_INTENT_PATTERN)
  intent_id!: string;
}

/** Remove a claim (also the domain-loss path); always audited. */
export class TenancyLifecycleRemoveDomainDto {
  @ApiProperty({ minLength: 3, maxLength: 500 })
  @IsString()
  @Length(3, 500)
  reason!: string;

  @ApiProperty({ description: 'Stable client intent id (1-128 chars)' })
  @Matches(LIFECYCLE_INTENT_PATTERN)
  intent_id!: string;
}

/** Claim projection: the caller's own claim; carries no access, session or role. */
export class TenancyLifecycleDomainClaimResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  tenant_id!: string;

  @ApiProperty()
  domain!: string;

  @ApiProperty({ enum: TENANT_DOMAIN_CLAIM_STATES })
  state!: TenantDomainClaimState;

  @ApiProperty({ nullable: true, type: String })
  challenge_ref!: string | null;

  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  challenge_expires_at!: Date | null;

  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  verified_at!: Date | null;

  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  removed_at!: Date | null;

  @ApiProperty({ minimum: 1 })
  version!: number;
}

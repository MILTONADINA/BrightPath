import { ApiProperty } from '@nestjs/swagger';
import { Matches } from 'class-validator';

export const LIFECYCLE_INTENT_PATTERN = /^[A-Za-z0-9._:-]{1,128}$/;

/** DNS-label shaped slug: 3-63 chars, a-z 0-9 and inner hyphens only. */
export const TENANT_SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]{1,61})[a-z0-9]$/;

export const TENANT_SLUG_CLAIM_STATES = [
  'reserved',
  'confirmed',
  'released',
  'expired',
] as const;
export type TenantSlugClaimState = (typeof TENANT_SLUG_CLAIM_STATES)[number];

/** BP-TENANT-SLUG-CLAIM-001: reserve a slug in the verified unique namespace. */
export class TenancyLifecycleReserveSlugDto {
  @ApiProperty({
    pattern: TENANT_SLUG_PATTERN.source,
    description:
      'Lower-case DNS label (3-63 chars). Not normalised: send it exact.',
  })
  @Matches(TENANT_SLUG_PATTERN)
  slug!: string;

  @ApiProperty({ description: 'Stable client intent id (1-128 chars)' })
  @Matches(LIFECYCLE_INTENT_PATTERN)
  intent_id!: string;
}

/** Confirm or release a reserved slug claim: one transition per intent. */
export class TenancyLifecycleSlugTransitionDto {
  @ApiProperty({ description: 'Stable client intent id (1-128 chars)' })
  @Matches(LIFECYCLE_INTENT_PATTERN)
  intent_id!: string;
}

/**
 * Claim projection. Carries the caller's own claim only; it never carries a
 * session, role, membership, school or another tenant's data.
 */
export class TenancyLifecycleSlugClaimResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  tenant_id!: string;

  @ApiProperty()
  slug!: string;

  @ApiProperty({ enum: TENANT_SLUG_CLAIM_STATES })
  state!: TenantSlugClaimState;

  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  expires_at!: Date | null;

  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  confirmed_at!: Date | null;

  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  released_at!: Date | null;

  @ApiProperty({ minimum: 1 })
  version!: number;
}

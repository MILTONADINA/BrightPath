import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsEmail,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/**
 * Feature 21 invitation contracts (US-21.2, US-21.3). The inviter, tenant and
 * actor come from the verified session; the leaf school is checked against
 * the inviter's live scope; no role string is accepted (an invitation creates
 * no role assignment at issue, BLUEPRINT.md 4.2).
 */

const OPAQUE_REF = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

/**
 * P3 matrix G-10: the staff ceremony gains a guardian purpose. `staff` is the
 * OWNER-INVITE-001 Option A invitation; `guardian` is bound to exactly one
 * existing live learner_relationships row instead of a role ceiling.
 */
export const INVITATION_PURPOSES = ['staff', 'guardian'] as const;
export type InvitationPurpose = (typeof INVITATION_PURPOSES)[number];

export class IdentityInvitationIssueDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'Leaf school the invitation is bound to',
    format: 'uuid',
  })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({
    description: 'Contact the invitation is delivered to',
    maxLength: 254,
  })
  @IsString()
  @MaxLength(254)
  @IsEmail({ allow_display_name: false, require_tld: true })
  contact_email!: string;

  @ApiProperty({
    description: 'Opaque grant-ceiling reference within the inviter ceiling',
  })
  @IsString()
  @MaxLength(128)
  @Matches(OPAQUE_REF)
  capability_ceiling_ref!: string;

  @ApiPropertyOptional({
    description:
      'Ceremony purpose (P3 matrix G-10). staff (default) issues an OWNER-INVITE-001 staff invitation. guardian names one existing live guardian learner relationship whose party is not yet bound; acceptance binds that party and grants nothing else.',
    enum: INVITATION_PURPOSES,
    default: 'staff',
  })
  @IsOptional()
  @IsIn([...INVITATION_PURPOSES])
  purpose?: InvitationPurpose;

  @ApiPropertyOptional({
    description:
      'P3 G-10 guardian purpose only: the existing learner relationship at this school the invitation is bound to. Required with purpose guardian and refused for a staff invitation.',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  relationship_id?: string;
}

export class IdentityInvitationAcceptDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ description: 'The single-use secret from the delivered link' })
  @IsString()
  @Matches(/^[0-9a-f]{64}$/)
  token!: string;
}

export class IdentityInvitationRevokeDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  expected_version!: number;
}

export class IdentityInvitationIssuedDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() state!: string;
  @ApiProperty() expires_at!: string;
  @ApiProperty() version!: number;
}

/**
 * 201 response of the issuing calls (INV-SEC-218): the one-time link appears
 * only on the first issue of an intent, never on replay or any later read.
 */
export class IdentityInvitationIssuedWithLinkDto extends IdentityInvitationIssuedDto {
  @ApiPropertyOptional({
    description:
      'One-time invitation link (token in the URL fragment). Returned once, to the issuer, on first issue only; never stored, logged or replayed.',
  })
  setup_link?: string;

  @ApiProperty({
    description:
      'True when this response carries the link; false on replay or when no portal origin is configured',
  })
  link_shown!: boolean;
}

/** 200 response of POST /identity/invitations/accept: the consumed invitation and its grant. */
export class IdentityInvitationAcceptedDto {
  @ApiProperty({ format: 'uuid' }) invitation_id!: string;
  @ApiProperty({
    description:
      'Opaque grant reference issued by the grant port; for a guardian invitation (P3 G-10) the learner relationship whose party binding acceptance granted',
  })
  grant_id!: string;
}

/**
 * Body of POST /identity/invitations/:id/reissue (INV-SEC-221): the same
 * compare-and-set as a revoke. One `intent_id` names both the revoke of the
 * pending row and the issue of its replacement.
 */
export class IdentityInvitationReissueDto extends IdentityInvitationRevokeDto {}

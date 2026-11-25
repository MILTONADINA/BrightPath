import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  Min,
} from 'class-validator';
import {
  RELEASE_ACTIVATION_STATES,
  type ReleaseActivationState,
} from '../release-activation/release-activation-states';
import { SHA256_DIGEST } from './release-authority-canonical.helper';
import type { TransitionRequest } from './release-authority-transition.helper';

/**
 * ADR-007 control-plane wire shapes (D-CP-1..D-CP-9). Every field is the
 * exact domain name; the DTO adds no alias, no default and no coercion that
 * the transition engine would not accept itself. Validation here is a
 * socket-level bound only: authority is decided by the installed operator
 * session and the root-signed receipts the store verifies.
 */

/** The exact `isIdentifier` alphabet the store binds into its digests. */
export const CONTROL_IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,159}$/;

/**
 * D10-6: the one owner act this request is. It is a declaration, never a
 * grant: the server refuses any act the ADR does not allow for the requested
 * edge, and the owner session plus the verified WIDEN receipt remain the
 * only authority.
 */
export const CONTROL_OWNER_ACTS = [
  'OWNER_SESSION',
  'EMERGENCY_DISABLE',
  'EMERGENCY_SUSPEND',
] as const;
export type ControlOwnerAct = (typeof CONTROL_OWNER_ACTS)[number];

export class ControlIntentDto {
  @ApiProperty({ maxLength: 160 })
  @IsString()
  @Matches(CONTROL_IDENTIFIER)
  intent_id!: string;

  @ApiProperty({ maxLength: 160 })
  @IsString()
  @Matches(CONTROL_IDENTIFIER)
  request_id!: string;

  @ApiProperty({
    maxLength: 160,
    description:
      'Audit attribution only (review F4). The resolved operator session must name the same principal.',
  })
  @IsString()
  @Matches(CONTROL_IDENTIFIER)
  actor_ref!: string;
}

export class ControlAdmissionDto extends ControlIntentDto {
  @ApiProperty({
    maxLength: 65_536,
    description:
      'The exact signed document bytes (UTF-8 text). Signature, provenance and catalogue are verified against the installed boot policy; the digest of these bytes must equal the one bound to the operator session.',
  })
  @IsString()
  @Length(2, 65_536)
  document!: string;
}

export class ControlTransitionDto extends ControlIntentDto {
  @ApiProperty({ maxLength: 160 })
  @IsString()
  @Matches(CONTROL_IDENTIFIER)
  target_key!: string;

  @ApiProperty({ description: 'sha256:<64 lowercase hex>' })
  @IsString()
  @Matches(SHA256_DIGEST)
  manifest_digest!: string;

  @ApiProperty({ enum: RELEASE_ACTIVATION_STATES })
  @IsIn(RELEASE_ACTIVATION_STATES)
  from!: ReleaseActivationState;

  @ApiProperty({ enum: RELEASE_ACTIVATION_STATES })
  @IsIn(RELEASE_ACTIVATION_STATES)
  to!: ReleaseActivationState;

  @ApiProperty({
    minimum: 0,
    maximum: 2_147_483_647,
    description:
      'Compare-and-set precondition: the activation row_version the caller decided from. A stale value is refused; it is never defaulted or re-read.',
  })
  @IsInt()
  @Min(0)
  @Max(2_147_483_647)
  expected_row_version!: number;

  @ApiPropertyOptional({
    maxLength: 65_536,
    description:
      'Signed WIDEN owner receipt; required for every widening edge.',
  })
  @IsOptional()
  @IsString()
  @Length(2, 65_536)
  owner_receipt?: string;

  @ApiPropertyOptional({ maxLength: 65_536 })
  @IsOptional()
  @IsString()
  @Length(2, 65_536)
  anti_rollback_receipt?: string;

  @ApiProperty({
    enum: CONTROL_OWNER_ACTS,
    description:
      'D10-6 owner act for this edge. The stop edges accept the owner session or the emergency signature; a terminal REVOKE accepts only the emergency-disable act.',
  })
  @IsIn(CONTROL_OWNER_ACTS)
  owner_act!: ControlOwnerAct;
}

export class ControlIntentIdParamDto {
  @ApiProperty({ maxLength: 160 })
  @IsString()
  @Matches(CONTROL_IDENTIFIER)
  intentId!: string;
}

/** The admit/transition intent triple; audit attribution only (review F4). */
export function intentOf(dto: ControlIntentDto) {
  return {
    intent_id: dto.intent_id,
    request_id: dto.request_id,
    actor_ref: dto.actor_ref,
  };
}

/** Exact projection; no field is renamed, coerced or defaulted. */
export function toTransitionRequest(
  dto: ControlTransitionDto,
): TransitionRequest {
  return {
    target_key: dto.target_key,
    manifest_digest: dto.manifest_digest,
    from: dto.from,
    to: dto.to,
    expected_row_version: dto.expected_row_version,
    intent_id: dto.intent_id,
    request_id: dto.request_id,
    actor_ref: dto.actor_ref,
    owner_receipt: dto.owner_receipt ?? null,
    anti_rollback_receipt: dto.anti_rollback_receipt ?? null,
  };
}

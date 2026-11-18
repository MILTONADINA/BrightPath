import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, Matches, MaxLength, MinLength } from 'class-validator';
import {
  INVITATION_INVALID_CODE,
  maskInvitationEmail,
} from './invitation-generic-failure.helper';
import type { Feature96InvitationPreviewResponseDto } from './dto/invitation-preview-body.dto';

/**
 * Feature 96 (FR-009, BR-05, US-96.3) — the legacy public path-token preview
 * `GET /onboarding/invitation/:token` stays routable until the OWNER-INVITE-001
 * cutover (O-96-3), but it answers EXACTLY what the body-token preview answers:
 * one generic body for every non-pending cause (unknown, revoked, expired,
 * accepted, re-issued), and for a pending invitation only the role label, the
 * school name and a masked address. It never returns the username, display
 * name, full address, status or expiry, so a token holder cannot tell revoked
 * from expired or learn who was invited.
 */

/** Same token shape the body-token DTO accepts (Feature96InvitationPreviewDto). */
export class Feature96LegacyInvitationTokenParamDto {
  @ApiProperty({ description: 'Invitation token (legacy path form)' })
  @IsString()
  @MinLength(32)
  @MaxLength(128)
  @Matches(/^[A-Za-z0-9_-]+$/)
  token!: string;
}

/** Legacy preview response: the masked/generic shape and nothing else. */
export class Feature96LegacyInvitationPreviewResponseDto {
  @ApiProperty({ description: 'False for every invalid-link cause' })
  valid!: boolean;

  @ApiPropertyOptional({
    description: 'Present only when valid is false; always INVITATION.INVALID',
    example: INVITATION_INVALID_CODE,
  })
  code?: string;

  @ApiPropertyOptional({ description: 'Role label of the intended grant' })
  role?: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'School name, if the grant is school-bound',
  })
  school_name?: string | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'Masked invitee address, e.g. j***@example.org',
  })
  masked_email?: string | null;
}

/** The one generic answer for every non-pending cause. */
export function genericLegacyInvitationPreview(): Feature96LegacyInvitationPreviewResponseDto {
  return { valid: false, code: INVITATION_INVALID_CODE };
}

/**
 * Explicit allowlist mapping of the body-token preview answer onto the legacy
 * route. `expires_at` is dropped (BR-05) and an invalid answer is rebuilt from
 * the constant so no other field can ride along.
 */
export function toLegacyMaskedInvitationPreview(
  body: Feature96InvitationPreviewResponseDto,
): Feature96LegacyInvitationPreviewResponseDto {
  if (!body.valid || !body.role) return genericLegacyInvitationPreview();
  return {
    valid: true,
    role: body.role,
    school_name: body.school_name ?? null,
    masked_email: body.masked_email ?? null,
  };
}

/**
 * Deprecated projection kept only so `OnboardingInvitationAcceptanceService
 * .getInvitationByToken` (no longer routed) cannot leak identity data if a
 * caller reappears: it selects the role and address only and masks the address.
 * The integrator removes it together with that method.
 */
export const INVITATION_PREVIEW_SELECT = {
  role: true,
  email: true,
} as const;

interface InvitationPreviewRecord {
  role: string;
  email: string | null;
}

/** @deprecated use InvitationPreviewBodyService + toLegacyMaskedInvitationPreview. */
export function toInvitationPreview(
  invitation: InvitationPreviewRecord,
): Feature96LegacyInvitationPreviewResponseDto {
  return {
    valid: true,
    role: invitation.role,
    school_name: null,
    masked_email: maskInvitationEmail(invitation.email),
  };
}

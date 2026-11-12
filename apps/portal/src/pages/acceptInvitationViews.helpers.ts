/**
 * Helpers for AcceptInvitation views.
 * Extracted to keep the .tsx file as a component-only export
 * (required by react-refresh/only-export-components).
 */
import { APP_ROLES } from "@/lib/rbac-constants";
import {
  getRedeemableInvitationEmail,
  USERNAME_ONLY_INVITATION_UNAVAILABLE_MESSAGE,
} from "@/lib/invitations/invitationEmail";
import { INVITATION_LINK_REFUSAL } from "./acceptInvitationHelpers";

export const DOMAIN_ONBOARDING_REQUIRED =
  "This role must be provisioned through its domain onboarding endpoint";

const REDEEMABLE_INVITATION_ROLES = new Set<string>([
  APP_ROLES.OWNER,
  APP_ROLES.ORG_ADMIN,
  APP_ROLES.PRINCIPAL,
]);

/** Mirrors backend custom-invitation-role.policy normalization. */
export function normalizeCustomInvitationRole(role: string): string | null {
  const normalized = role.toLowerCase().trim();
  const canonical =
    normalized === APP_ROLES.SCHOOL_OWNER ? APP_ROLES.OWNER : normalized;
  return REDEEMABLE_INVITATION_ROLES.has(canonical) ? canonical : null;
}

export interface InvitationPreviewLike {
  email?: string | null;
  role: string;
  expires_at: string;
}

export interface InvitationViewState {
  message: string;
  /** True when the refusal concerns the invitation itself (not a dead link). */
  setupUnavailable: boolean;
}

/**
 * Resolves the refusal to show before any credential is collected. Unknown,
 * used, expired and swapped links share ONE identity-opaque message (FR-003),
 * so a holder cannot learn whether an invitation ever existed.
 */
export function resolveInvitationViewState(
  token: string | null,
  loadFailed: boolean,
  invitation: InvitationPreviewLike | null | undefined,
  now: Date = new Date(),
): InvitationViewState | null {
  if (!token || loadFailed) {
    return { message: INVITATION_LINK_REFUSAL, setupUnavailable: false };
  }
  if (!invitation) return null;
  if (new Date(invitation.expires_at) < now) {
    return { message: INVITATION_LINK_REFUSAL, setupUnavailable: false };
  }
  if (!normalizeCustomInvitationRole(invitation.role)) {
    return { message: DOMAIN_ONBOARDING_REQUIRED, setupUnavailable: true };
  }
  if (!getRedeemableInvitationEmail(invitation.email)) {
    return {
      message: USERNAME_ONLY_INVITATION_UNAVAILABLE_MESSAGE,
      setupUnavailable: true,
    };
  }
  return null;
}

/**
 * Resolve post-accept redirect path based on the invitation role.
 */
export function resolveRedirectForRole(role: string | undefined): string {
  const normalized = role?.toLowerCase();
  if (normalized === "admin" || normalized === "school_admin" || normalized === "owner") {
    return "/admin/dashboard";
  }
  if (normalized === "teacher") return "/teacher/home";
  if (normalized === "student") return "/student/home";
  if (normalized === "parent") return "/parent/home";
  return "/dashboard";
}

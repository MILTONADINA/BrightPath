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
 * Feature 96 (FR-009, US-96.3, Screen Requirements "Accept screen"): ONE
 * message for every invalid-link cause — unknown, revoked, expired, already
 * used, re-issued, wrong account. It never hints which rule refused and never
 * names the invitee. Matches the backend INVITATION_INVALID_MESSAGE.
 */
export const GENERIC_INVALID_INVITATION_MESSAGE =
  "This invitation link is not valid. Ask your administrator for a new invitation.";

export const GENERIC_INVALID_INVITATION_TITLE = "Invalid Invitation";

/** Not an invalid-link cause: the preview could not be reached at all. */
export const INVITATION_CONNECTION_ERROR_MESSAGE =
  "We could not check this invitation right now. Check your connection and try again.";

/** Transient acceptance failure (server-owned text may replace it). */
export const GENERIC_ACCEPT_FAILURE_MESSAGE =
  "Could not accept this invitation. Please try again, or ask your administrator to resend it.";

/** Shown when the typed address cannot be the masked one; reveals nothing new. */
export const INVITATION_EMAIL_MISMATCH_MESSAGE =
  "Enter the email address this invitation was sent to.";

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

/** Human role label, e.g. `school_owner` -> `school owner`. */
export function formatInvitationRoleLabel(role: string): string {
  return role.replace(/_/g, " ");
}

/**
 * The backend masks `jane@example.org` as `j***@example.org`. The invitee
 * types their full address (the portal never receives it); this UX check only
 * catches typos against the mask — the backend enforces exact equality with
 * the bound address on accept.
 */
export function emailMatchesMask(email: string, mask: string | null): boolean {
  const typed = email.trim().toLowerCase();
  if (!mask || !typed) return false;
  const at = mask.lastIndexOf("@");
  const typedAt = typed.lastIndexOf("@");
  if (at <= 0 || typedAt <= 0) return false;
  const maskFirst = mask[0].toLowerCase();
  const maskDomain = mask.slice(at).toLowerCase();
  return typed[0] === maskFirst && typed.slice(typedAt) === maskDomain;
}

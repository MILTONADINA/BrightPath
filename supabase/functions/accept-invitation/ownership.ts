// Existing-account ownership check for accept-invitation (R8-22).
//
// When an invitation targets an email that ALREADY has an account, accepting
// it overwrites that account's tenant_id + role (re-homing it into the
// inviter's tenant). Before the fix, the existing-user branch ran with no
// authentication at all — anyone holding the invitation token (including the
// inviting admin, who receives it from create-invitation) could silently move
// a pre-existing account between tenants.
//
// The hardened backend path (onboarding-invitation-acceptance.service.ts)
// enforces an email match against the AUTHENTICATED caller. This pure helper
// captures the same rule so the edge function and its regression test share
// one source of truth. It is side-effect-free (no Supabase client) and only
// decides ownership from already-resolved inputs.

export interface OwnershipInputs {
  // The invited email (from the invitation row).
  invitationEmail: string;
  // The user id Supabase resolved for that email (the account being re-homed).
  existingUserId: string;
  // The authenticated caller resolved from the request JWT, if any.
  caller?: { id?: string | null; email?: string | null } | null;
  // True only if a supplied password successfully signed in AS existingUserId.
  passwordVerifiedAsUserId?: string | null;
}

/**
 * Decide whether the caller has PROVEN ownership of the pre-existing account
 * and may therefore have its profile re-homed into the invitation's tenant.
 *
 * Ownership is proven when EITHER:
 *   - the authenticated caller's id equals the existing account's id, OR
 *   - the authenticated caller's email equals the invitation email (case-
 *     insensitive), OR
 *   - a supplied password verified a sign-in as the existing account.
 *
 * Holding the invitation token alone proves nothing and returns false.
 */
export function callerOwnsExistingAccount(inputs: OwnershipInputs): boolean {
  const { invitationEmail, existingUserId, caller, passwordVerifiedAsUserId } =
    inputs;

  if (caller?.id && caller.id === existingUserId) {
    return true;
  }
  if (
    caller?.email &&
    invitationEmail &&
    caller.email.toLowerCase() === invitationEmail.toLowerCase()
  ) {
    return true;
  }
  if (passwordVerifiedAsUserId && passwordVerifiedAsUserId === existingUserId) {
    return true;
  }
  return false;
}

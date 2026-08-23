import { Logger } from '@nestjs/common';
import { InvitationAcceptanceGuardError } from './onboarding-invitation-acceptance.guard';

/**
 * INV-SEC-005 — the acceptance envelope must not carry internal error text.
 *
 * POST /onboarding/invitation/accept answers 200 with `{ success, error }` (the
 * portal branches on the body, not the status — SG-29/BDB-12), which means the
 * global HttpExceptionFilter NEVER sees this path and cannot redact it. The
 * un-narrowed fallthrough used to `String(error)` any failure into that body:
 * `String(PrismaClientKnownRequestError)` is the full multi-line invocation
 * text — failing query, argument values, and the tenant_id in the WHERE —
 * handed to an invitee who is, by definition, not yet a member of the tenant.
 *
 * Guard errors are authored by us and are safe to surface (they are the reason
 * the caller cannot accept). Everything else is logged server-side and answered
 * with one stable, actionable message.
 *
 * Extracted to its own file so the service stays under the 200-line budget.
 */
export const INVITATION_ACCEPT_FAILED =
  'Could not accept this invitation. Please try again, or ask your administrator to resend it.';

export interface InvitationAcceptanceFailure {
  success: false;
  error: string;
}

export function toInvitationAcceptanceFailure(
  logger: Logger,
  userSub: string,
  error: unknown,
): InvitationAcceptanceFailure {
  if (error instanceof InvitationAcceptanceGuardError) {
    return { success: false, error: error.message };
  }
  // R71-12: the role-grant onboarding transaction failing was swallowed with no
  // operator observability — log it (Sentry picks up logger.error) before
  // returning the {success:false,error} envelope the portal branches on.
  logger.error(
    `acceptInvitation failed (user=${userSub})`,
    error instanceof Error ? error.stack : String(error),
  );
  return { success: false, error: INVITATION_ACCEPT_FAILED };
}

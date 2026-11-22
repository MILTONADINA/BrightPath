import { isReleaseRestrictedRuntime } from '../common/guards/release-admission.guard';
import type { CeremonyLinkMailPort } from '../auth/web-ceremonies/ceremony-link-mailer.helper';
import {
  UNCONFIGURED_INVITATION_PORTS,
  type InvitationPolicyPorts,
} from './identity-invitation.ports';

/**
 * OWNER-INVITE-001 Option A / feature 21 FR-020 / feature 05 US-05.3: the one
 * notification an invitation sends.
 *
 * Issuing an invitation creates no provider user and no role; the mailed link
 * is the ACCOUNT_SETUP ceremony URL and carries the invitation's own single-use
 * token as its only secret (`#t=` is the accept-page fragment the portal
 * already reads, `purpose=setup` marks what the link is for). Delivery goes
 * through the backend's single transactional-email operation (LB-17) — never a
 * second mail path — so a refused send fails the delivery instead of claiming
 * success.
 */
type DeliveryPort = Pick<InvitationPolicyPorts, 'deliver'>;

/** Portal route that owns the invitation link (AcceptInvitation.tsx). */
export const INVITATION_SETUP_PATH = '/accept';

/**
 * The emailed URL: exact portal origin, fixed route, token and purpose in the
 * fragment (never a query string, never a server log or Referer header).
 */
export function invitationSetupUrl(origin: string, token: string): string {
  return `${origin}${INVITATION_SETUP_PATH}#t=${token}&purpose=setup`;
}

/**
 * Exact origin of the configured portal, https only; null when missing or
 * malformed. A link that would not be accepted by the ceremony's own
 * same-origin proof is never emailed.
 */
export function setupLinkOrigin(value: string | undefined): string | null {
  if (!value?.trim()) return null;
  try {
    const url = new URL(value.trim());
    if (url.protocol !== 'https:') return null;
    if (url.pathname !== '/' || url.search || url.hash) return null;
    return url.origin;
  } catch {
    return null;
  }
}

/**
 * ESE ACCOUNT_SETUP_LINK (EMAIL-SYSTEM-EFFECT catalogue row 2): the system
 * email boundary re-resolves the message from the persisted SETUP
 * `bff_ceremony_links` row named by its issuance id, carrying the invitation's
 * tenant and inviter provenance. The issuer persists that row for this
 * invitation and returns its id; without one nothing can be emailed.
 */
export type SetupLinkIssuer = (
  args: Parameters<InvitationPolicyPorts['deliver']>[0],
) => Promise<string>;

export class SetupLinkInvitationDelivery implements DeliveryPort {
  constructor(
    private readonly mail: Pick<CeremonyLinkMailPort, 'sendLink'>,
    private readonly origin: string,
    private readonly issue: SetupLinkIssuer,
  ) {}

  async deliver(
    args: Parameters<InvitationPolicyPorts['deliver']>[0],
  ): Promise<'sent' | 'failed'> {
    try {
      const issuanceId = await this.issue(args);
      await this.mail.sendLink({
        issuanceId,
        to: args.contactEmail.trim(),
        purpose: 'SETUP',
        url: invitationSetupUrl(this.origin, args.token),
      });
      return 'sent';
    } catch {
      // Provider and transport text never crosses this boundary.
      return 'failed';
    }
  }
}

/** An own-property `deliver`, so the module's object spread keeps it. */
function setupDelivery(adapter: SetupLinkInvitationDelivery): DeliveryPort {
  return { deliver: (args) => adapter.deliver(args) };
}

/**
 * Evaluated once by the IdentityModule provider factory at startup. The
 * ceremony link wins; without a portal origin and a mail operation nothing is
 * sent and the issue path withdraws the pending invitation (FR-020).
 */
export function invitationSetupDeliveryBinding(
  mail: Pick<CeremonyLinkMailPort, 'sendLink'> | null,
  env: Readonly<Record<string, string | undefined>> = process.env,
  issue: SetupLinkIssuer | null = null,
): DeliveryPort {
  const origin = setupLinkOrigin(env.BFF_PORTAL_ORIGIN);
  // No setup-link issuer is bound yet: the raw invitation token is not an
  // ACCOUNT_SETUP_LINK source, so real-email delivery refuses and the issue
  // path withdraws the invitation (FR-020) until one is.
  if (!mail || !issue || !origin || isReleaseRestrictedRuntime(env)) {
    return { deliver: (args) => UNCONFIGURED_INVITATION_PORTS.deliver(args) };
  }
  return setupDelivery(new SetupLinkInvitationDelivery(mail, origin, issue));
}

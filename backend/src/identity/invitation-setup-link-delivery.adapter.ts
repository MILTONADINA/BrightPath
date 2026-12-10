import { isReleaseRestrictedRuntime } from '../common/guards/release-admission.guard';
import { createHash } from 'node:crypto';
import type { EmailService } from '../communication/email/email.service';
import type { PrismaService } from '../prisma/prisma.service';
import {
  invitationDeliveryOutcome,
  type InvitationDeliveryOutcome,
} from './invitation-delivery-outcome.helper';
import {
  digestInvitationContact,
  hashInvitationToken,
} from './identity-invitation-token.helper';
import {
  UNCONFIGURED_INVITATION_PORTS,
  type InvitationPolicyPorts,
} from './identity-invitation.ports';

/**
 * OWNER-INVITE-001 Option A / feature 21 FR-020 / feature 05 US-05.3: the one
 * notification an invitation sends.
 *
 * Issuing an invitation creates no provider user and no role; the mailed link
 * is the invitation accept URL and carries the invitation's own single-use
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

export class SetupLinkInvitationDelivery implements DeliveryPort {
  constructor(
    private readonly mail: Pick<EmailService, 'sendEmail'>,
    private readonly prisma: Pick<
      PrismaService,
      'identity_invitations' | 'schools'
    >,
    private readonly origin: string,
  ) {}

  async deliver(
    args: Parameters<InvitationPolicyPorts['deliver']>[0],
  ): Promise<InvitationDeliveryOutcome> {
    let attempted = false;
    try {
      if (!args.organizationId) return 'failed';
      const row = await this.prisma.identity_invitations.findFirst({
        where: {
          id: args.invitationId,
          tenant_id: args.tenantId,
          organization_id: args.organizationId,
          state: 'pending',
          token_hash: hashInvitationToken(args.token),
          intended_contact_digest: digestInvitationContact(args.contactEmail),
          expires_at: args.expiresAt,
        },
      });
      if (!row) return 'failed';
      // The tenant boundary requires a real leaf school, never a fabricated one.
      // schools.id is an independent profile UUID; invitations and ADR-006
      // authorization carry the leaf organization (schools.organization_id).
      const school = await this.prisma.schools.findFirst({
        where: {
          organization_id: row.organization_id,
          tenant_id: args.tenantId,
        },
        select: { organization_id: true },
      });
      if (!school) return 'failed';
      // Persisted version is the delivery generation; retries reuse its UUID.
      const hex = createHash('sha256')
        .update(JSON.stringify(['invitation-email-v1', row.id, row.version]))
        .digest('hex');
      const intentId = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
      attempted = true;
      const result = await this.mail.sendEmail(
        {
          to: args.contactEmail.trim(),
          subject: 'Your BrightPath invitation',
          text: `Accept your invitation: ${invitationSetupUrl(this.origin, args.token)}`,
        },
        {
          scope: {
            tenantId: row.tenant_id,
            organizationId: school.organization_id,
            actorId: row.issued_by,
          },
          intentId,
        },
      );
      return invitationDeliveryOutcome(result);
    } catch {
      // Provider and transport text never crosses this boundary.
      return attempted ? 'indeterminate' : 'failed';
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
  mail: Pick<EmailService, 'sendEmail'> | null,
  prisma: Pick<PrismaService, 'identity_invitations' | 'schools'>,
  env: Readonly<Record<string, string | undefined>> = process.env,
): DeliveryPort {
  const origin = setupLinkOrigin(env.BFF_PORTAL_ORIGIN);
  if (!mail || !origin || isReleaseRestrictedRuntime(env)) {
    return { deliver: (args) => UNCONFIGURED_INVITATION_PORTS.deliver(args) };
  }
  return setupDelivery(new SetupLinkInvitationDelivery(mail, prisma, origin));
}

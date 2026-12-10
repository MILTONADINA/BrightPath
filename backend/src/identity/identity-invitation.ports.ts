import type { Prisma } from '@prisma/client';
import type { InvitationDeliveryOutcome } from './invitation-delivery-outcome.helper';

/**
 * Adapters for facts this feature does not own. UNCONFIGURED_INVITATION_PORTS
 * answers the refusing value everywhere; IdentityModule binds the
 * OWNER-GRANT-001 role-grant template instead
 * (auth/role-grants/role-grant-invitation.ports.ts) for the ceiling and the
 * acceptance grant; the shared factory binds guarded system-mail delivery:
 * - with UNCONFIGURED ports nothing is within a ceiling and no grant is written;
 * - separation-of-duty conflict rules have no decided table;
 * - release-restricted delivery requires exact signed system-mail child
 *   admission; its missing production registry still refuses;
 * - known non-delivery withdraws the pending invitation (FR-020), while an
 *   indeterminate effect preserves its usable single-use link.
 */
export interface InvitationPolicyPorts {
  withinInviterCeiling(args: {
    tenantId: string;
    inviterId: string;
    organizationId: string;
    capabilityCeilingRef: string;
  }): Promise<boolean>;
  separationOfDutyClear(args: {
    tenantId: string;
    inviterId: string;
    organizationId: string;
    capabilityCeilingRef: string;
  }): Promise<boolean>;
  deliver(args: {
    tenantId: string;
    organizationId?: string;
    invitationId: string;
    contactEmail: string;
    token: string;
    expiresAt: Date;
  }): Promise<InvitationDeliveryOutcome>;
  /**
   * Write the scoped grant inside the acceptance transaction; null = no grant
   * (unknown role or a refused rule), and the acceptance rolls back.
   */
  grantOnAcceptance(
    tx: Prisma.TransactionClient,
    args: {
      tenantId: string;
      organizationId: string;
      subjectId: string;
      capabilityCeilingRef: string;
      /** The inviter; the grant's granted_by, re-checked as a current grantor. */
      inviterId: string;
      /** The consumed invitation; the grant's durable intent id. */
      invitationId: string;
    },
  ): Promise<string | null>;
}

export const UNCONFIGURED_INVITATION_PORTS: InvitationPolicyPorts = {
  withinInviterCeiling: () => Promise.resolve(false),
  separationOfDutyClear: () => Promise.resolve(false),
  deliver: () => Promise.resolve('failed'),
  grantOnAcceptance: () => Promise.resolve(null),
};

export const INVITATION_POLICY_PORTS = Symbol('INVITATION_POLICY_PORTS');

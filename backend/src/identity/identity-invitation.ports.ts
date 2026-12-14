import type { Prisma } from '@prisma/client';

/**
 * Adapters for facts this feature does not own. UNCONFIGURED_INVITATION_PORTS
 * answers the refusing value everywhere; IdentityModule binds the
 * OWNER-GRANT-001 role-grant template instead
 * (auth/role-grants/role-grant-invitation.ports.ts) for the ceiling and the
 * acceptance grant, keeping delivery unconfigured:
 * - with UNCONFIGURED ports nothing is within a ceiling and no grant is written;
 * - separation-of-duty conflict rules have no decided table;
 * - delivery goes through the single email provider of OWNER-PROVIDER-001,
 *   which has no sandbox adapter wired here, so delivery fails and the
 *   pending invitation is withdrawn (FR-020) instead of lingering.
 * Real provider calls are out of scope (no live keys).
 */
export interface InvitationPolicyPorts {
  withinInviterCeiling(
    args: {
      tenantId: string;
      inviterId: string;
      organizationId: string;
      capabilityCeilingRef: string;
    },
    tx?: Prisma.TransactionClient,
  ): Promise<boolean>;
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
  }): Promise<'sent' | 'failed'>;
  /**
   * INV-SEC-219: set only by the in-app delivery port. Its `deliver` has no
   * external effect and 'sent' means only "the issuing response can carry the
   * link". A caller whose response cannot carry a link (platform tenant
   * provisioning) MUST treat an in-app port as undelivered.
   */
  readonly inApp?: true;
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

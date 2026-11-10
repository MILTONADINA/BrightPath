import type { Prisma } from '@prisma/client';

/**
 * Adapters for facts this feature does not own yet. In this build none is
 * configured, so every policy port answers the refusing value:
 * - the grant ceiling catalogue and grant template are OWNER-GRANT-001
 *   (undecided): nothing is within a ceiling and no grant is written;
 * - separation-of-duty conflict rules have no decided table;
 * - delivery goes through the single email provider of OWNER-PROVIDER-001,
 *   which has no sandbox adapter wired here, so delivery fails and the
 *   pending invitation is withdrawn (FR-020) instead of lingering.
 * Real provider calls are out of scope (no live keys).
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
    invitationId: string;
    contactEmail: string;
    token: string;
    expiresAt: Date;
  }): Promise<'sent' | 'failed'>;
  /** Write the scoped grant inside the acceptance transaction; null = none decided. */
  grantOnAcceptance(
    tx: Prisma.TransactionClient,
    args: {
      tenantId: string;
      organizationId: string;
      subjectId: string;
      capabilityCeilingRef: string;
    },
  ): Promise<string | null>;
}

export const UNCONFIGURED_INVITATION_PORTS: InvitationPolicyPorts = {
  withinInviterCeiling: async () => false,
  separationOfDutyClear: async () => false,
  deliver: async () => 'failed',
  grantOnAcceptance: async () => null,
};

export const INVITATION_POLICY_PORTS = Symbol('INVITATION_POLICY_PORTS');

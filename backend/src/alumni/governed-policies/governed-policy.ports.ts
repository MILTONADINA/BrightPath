import type { Prisma, PrismaClient } from '@prisma/client';
import type { ApproverFamily } from '../../approver-grants/approver-families';
import type { AuditService } from '../../audit/audit.service';

export interface PolicyActor {
  tenantId: string;
  organizationId: string;
  userId: string;
}

export type PolicyFamily =
  'alumni.quiet_hours' | 'alumni.directory_disclosure' | 'alumni.cost_owner';

/** All context is server-resolved. Role labels never implement these ports. */
export interface AlumniPolicyPorts {
  admitted(actor: PolicyActor, operation: string): Promise<boolean>;
  canPreparePolicy(actor: PolicyActor, family: PolicyFamily): Promise<boolean>;
  /**
   * A caller that writes on the answer passes its own transaction (feature 30
   * FR-026). PolicyFamily adds the two names approver-grants round 4 lists.
   */
  isNamedApprover(
    schoolOrInstitutionId: string,
    family: ApproverFamily | PolicyFamily,
    personId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean>;
  /** The one school this person holds the family's capability in, or null. */
  actingOrganizationId(
    tenantId: string,
    userId: string,
    family: PolicyFamily,
  ): Promise<string | null>;
}

export const REFUSED_ALUMNI_POLICY_PORTS: AlumniPolicyPorts = {
  admitted: () => Promise.resolve(false),
  canPreparePolicy: () => Promise.resolve(false),
  isNamedApprover: () => Promise.resolve(false),
  actingOrganizationId: () => Promise.resolve(null),
};

/** Injection token for the consumers. Unbound means the refusing ports above. */
export const ALUMNI_POLICY_PORTS = Symbol('ALUMNI_POLICY_PORTS');

/**
 * The dispatch worker's own token: it runs outside a request, so it must not
 * depend on the request-scoped approver binding above.
 */
export const ALUMNI_DISPATCH_POLICY_PORTS = Symbol(
  'ALUMNI_DISPATCH_POLICY_PORTS',
);

export interface PolicyDeps {
  prisma: PrismaClient;
  audit: Pick<AuditService, 'logAwait'>;
  ports: AlumniPolicyPorts;
}

export interface PolicyEvidence {
  intentId: string;
  reason: string;
  evidenceRef: string;
  provenance: string;
}

export interface QuietValues {
  timezone: string;
  startMinute: number;
  endMinute: number;
  effectiveFrom: string;
  effectiveUntil: string | null;
}

export interface FeedbackChoice extends PolicyEvidence {
  eventId: string;
  participantId: string;
  audience: string;
  granted: boolean;
  expectedVersion: number;
}

import type { PrismaClient } from '@prisma/client';
import type { AuditService } from '../../audit/audit.service';

export interface PolicyActor {
  tenantId: string;
  organizationId: string;
  userId: string;
}

/** All context is server-resolved. Role labels never implement these ports. */
export interface AlumniPolicyPorts {
  admitted(actor: PolicyActor, operation: string): Promise<boolean>;
  canPreparePolicy(actor: PolicyActor): Promise<boolean>;
  isNamedApprover(
    schoolOrInstitutionId: string,
    family: 'alumni.quiet_hours',
    personId: string,
  ): Promise<boolean>;
}

export const REFUSED_ALUMNI_POLICY_PORTS: AlumniPolicyPorts = {
  admitted: () => Promise.resolve(false),
  canPreparePolicy: () => Promise.resolve(false),
  isNamedApprover: () => Promise.resolve(false),
};

/** Injection token for the consumers. Unbound means the refusing ports above. */
export const ALUMNI_POLICY_PORTS = Symbol('ALUMNI_POLICY_PORTS');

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

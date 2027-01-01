/**
 * Feature 78 FR-001: who may read audit evidence, answered by the grant store
 * and never by a role label. A school principal: the stored named grant at the
 * acting school. A platform read: the signed roster duty and the live operator
 * grant. The second factor is read from the provider's elevation on the client
 * passed in, so a writing transaction decides on what it reads itself.
 */
import { loadSessionElevation } from '../auth/mfa-session-proof.helper';
import { operatorRefusal } from '../auth/role-grants/authority-source.operator.helper';
import type {
  OperatorRosterMarkStore,
  OperatorRosterSource,
} from '../auth/role-grants/authority-source.ports';
import { schoolsHolding } from '../auth/role-grants/school-capability-schools.helper';
import {
  deniedByDefaultSecurityAuditCapabilities,
  SECURITY_AUDIT_CAPABILITIES,
  type SecurityAuditCapabilitySource,
} from '../common/capabilities/security-audit.capabilities';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';

export interface ExportGrantQuestion {
  tenantId: string;
  userId: string;
  sessionId: string | null;
  actingSchoolId: string | null;
}

/** The roster duty of a cross-tenant audit read. */
export const PLATFORM_AUDIT_DUTY = SECURITY_AUDIT_CAPABILITIES.PLATFORM_READ;

type ExportSchools = NonNullable<
  SecurityAuditCapabilitySource['exportSchools']
>;

/** The acting school where the stored grant and second factor hold now. */
export function storedExportSchools(prisma: PrismaService): ExportSchools {
  return async (question, tx) => {
    const client = (tx ?? prisma) as PrismaService;
    const { tenantId, userId, sessionId, actingSchoolId } = question;
    if (!actingSchoolId) return [];
    const elevation = await loadSessionElevation(client, userId, sessionId);
    const held = await schoolsHolding(
      tenantId,
      userId,
      SECURITY_AUDIT_CAPABILITIES.EXPORT,
      new Date(),
      client,
      elevation !== null,
    );
    // The acting school narrows, also for a holder at two schools.
    return held.filter((school) => school === actingSchoolId);
  };
}

/** The production source: no role holds anything. */
export function storedSecurityAuditCapabilities(
  prisma: PrismaService,
  roster: OperatorRosterSource,
  marks: OperatorRosterMarkStore,
): SecurityAuditCapabilitySource {
  return {
    holds: (roles, capability) =>
      deniedByDefaultSecurityAuditCapabilities.holds(roles, capability),
    exportSchools: storedExportSchools(prisma),
    platformRead: async (personId, sessionId) => {
      const refusal = await operatorRefusal(
        { roster, marks },
        {
          personId,
          capability: PLATFORM_AUDIT_DUTY,
          now: new Date(),
          tx: prisma,
          records: false,
        },
      );
      if (refusal !== null) return false;
      if (!(await loadSessionElevation(prisma, personId, sessionId))) {
        throw new DomainException(
          ErrorCode.SECURITY_STEP_UP_REQUIRED,
          'Confirm a second factor to continue',
        );
      }
      return true;
    },
  };
}

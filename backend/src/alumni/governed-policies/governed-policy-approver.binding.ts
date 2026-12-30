import { APPROVER_FAMILIES } from '../../approver-grants/approver-families';
import type { NamedApproverService } from '../../approver-grants/named-approver.service';
import { holdsCapability } from '../../auth/role-grants/school-capability-holding.helper';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { isReleaseRestrictedRuntime } from '../../common/guards/release-admission.guard';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  REFUSED_ALUMNI_POLICY_PORTS,
  type AlumniPolicyPorts,
  type PolicyFamily,
} from './governed-policy.ports';

/** The families this module may ask for; no other listed family is reachable. */
const ALUMNI_FAMILIES: ReadonlySet<string> = new Set([
  'alumni.quiet_hours',
  'alumni.directory_disclosure',
  'alumni.cost_owner',
]);

/**
 * J137 and J174: the preparer capability of each family. A family absent here
 * has no preparer, no acting school and no admitted operation.
 */
const PREPARER: Partial<Record<PolicyFamily, string>> = {
  'alumni.directory_disclosure': 'alumni.directory_disclosure.propose',
  'alumni.cost_owner': 'alumni.cost_owner.request',
};

/** More schools than this are not answered. */
const SCHOOL_CAP = 200;

/**
 * Stored grants only (feature 30 FR-072 and FR-025). Admission is PROVISIONAL:
 * open only where the runtime is literally not release-restricted, and only for
 * the two families above, so no other consumer of these ports is admitted. No
 * port carries the session, so no second factor is passed.
 */
export function alumniPolicyPorts(
  named: Pick<NamedApproverService, 'isNamedApprover'>,
  prisma: PrismaService,
  environment: Readonly<Record<string, string | undefined>> = process.env,
): AlumniPolicyPorts {
  const isNamedApprover: AlumniPolicyPorts['isNamedApprover'] = (
    schoolOrInstitutionId,
    family,
    personId,
    tx,
  ) =>
    ALUMNI_FAMILIES.has(family) &&
    APPROVER_FAMILIES.some((listed) => listed === family)
      ? named.isNamedApprover(schoolOrInstitutionId, family, personId, tx)
      : Promise.resolve(false);

  const prepares = (
    tenantId: string,
    organizationId: string,
    userId: string,
    capability: string,
  ) =>
    holdsCapability(
      tenantId,
      organizationId,
      capability,
      userId,
      new Date(),
      prisma,
    ).catch((error: unknown) => {
      // No factor can be passed here, so a grant that needs one is not held.
      if (
        error instanceof DomainException &&
        error.code === ErrorCode.SECURITY_STEP_UP_REQUIRED
      )
        return false;
      throw error;
    });

  return {
    ...REFUSED_ALUMNI_POLICY_PORTS,
    isNamedApprover,
    admitted: (_actor, operation) =>
      Promise.resolve(
        isReleaseRestrictedRuntime(environment) === false &&
          Object.keys(PREPARER).some((family) =>
            operation.startsWith(`${family}.`),
          ),
      ),
    canPreparePolicy: (actor, family) => {
      // PROVISIONAL (J173): quiet hours has no preparer capability in the closed
      // catalogue, so only a school-named quiet-hours approver drafts, and a
      // different one publishes.
      if (family === 'alumni.quiet_hours')
        return isNamedApprover(actor.organizationId, family, actor.userId);
      const capability = PREPARER[family];
      return capability
        ? prepares(
            actor.tenantId,
            actor.organizationId,
            actor.userId,
            capability,
          )
        : Promise.resolve(false);
    },
    actingOrganizationId: async (tenantId, userId, family) => {
      const capability = PREPARER[family];
      if (!capability || !tenantId || !userId) return null;
      // Candidates only; each school is decided by the reader or the adapter.
      const rows = await prisma.access_grants.findMany({
        where: {
          tenant_id: tenantId,
          principal_id: userId,
          scope_kind: 'SCHOOL',
          status: 'ACTIVE',
        },
        select: { organization_id: true },
        distinct: ['organization_id'],
        orderBy: { organization_id: 'asc' },
        take: SCHOOL_CAP + 1,
      });
      if (rows.length > SCHOOL_CAP) return null;
      const held: string[] = [];
      for (const { organization_id: school } of rows) {
        if (!school) continue;
        if (
          (await prepares(tenantId, school, userId, capability)) ||
          (await isNamedApprover(school, family, userId))
        )
          held.push(school);
      }
      return held.length === 1 ? held[0] : null;
    },
  };
}

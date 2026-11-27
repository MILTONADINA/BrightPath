import { PrismaService } from '../../prisma/prisma.service';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { ConductGateError } from './conduct-errors';
import { runConductGate } from './conduct-intake.helper';
import { ConductPolicyVersionService } from './conduct-policy-version.service';

/** The closed triage outcomes recorded at intake (conduct-intake-triage.policy). */
const RECORDED_TRIAGE_STATUSES = ['screened', 'emergency_escalation'];

/**
 * FR-009 (BP-BLUEPRINT-0742-001) / US-60.1: preconditions of an investigator
 * assignment, checked before any write.
 *
 * 1. Triage precedes investigation: the case needs at least one conduct
 *    allegation in the same tenant, school leaf and case with a recorded
 *    triage outcome; otherwise 422 CONDUCT.INVESTIGATION.TRIAGE_REQUIRED.
 * 2. The investigator works to a code/policy version: a conduct policy version
 *    must be active for the case school now; otherwise 422 POLICY_MISSING,
 *    naming the missing policy. The returned id is bound to the assignment.
 *
 * The conflict-register check (assertConflictCleared) stays a separate,
 * later step, so a conflicted investigator is still refused.
 *
 * Emergency or protective action never rewrites an allegation: this gate and
 * the assignment only read conduct_allegations and write no learner_status,
 * and no protective-measure or review path updates or deletes an allegation or
 * evidence row (both tables are append-only), so exculpatory material and
 * allegation status survive emergency action.
 */
export async function assertInvestigationPreconditions(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
  incidentId: string,
  now: Date,
): Promise<{ policyVersionId: string }> {
  const triaged = await prisma.conduct_allegations.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      behavior_incident_id: incidentId,
      triage_status: { in: RECORDED_TRIAGE_STATUSES },
    },
    select: { id: true },
  });
  if (!triaged) {
    throw new DomainException(
      ErrorCode.CONDUCT_INVESTIGATION_TRIAGE_REQUIRED,
      'Triage must be recorded on this case before an investigator is assigned',
    );
  }

  const policy = await new ConductPolicyVersionService(prisma).activeForSchool(
    tenantId,
    organizationId,
    now,
  );
  if (!policy) {
    return runConductGate<never>(() => {
      throw new ConductGateError(
        'POLICY_MISSING',
        'Conduct policy does not decide: activeConductPolicyVersion',
      );
    });
  }
  return { policyVersionId: policy.id };
}

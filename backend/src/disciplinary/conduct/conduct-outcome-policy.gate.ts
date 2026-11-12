import { PrismaService } from '../../prisma/prisma.service';
import { ConductGateError } from './conduct-errors';
import { runConductGate } from './conduct-intake.helper';

/**
 * FR-007 / FR-015 / US-60.7: a sanction type must be permitted by the conduct
 * policy version in force for the student's school. The permitted types are a
 * school-policy value with no default (LB-07): with no policy in force, or one
 * that names none, the sanction is refused (POLICY_MISSING) naming the missing
 * element; a type the policy does not list is refused (OUTCOME_NOT_PERMITTED).
 * Reads are predicated on the tenant and the student's school.
 */
export async function assertOutcomePermittedByPolicy(
  prisma: Pick<PrismaService, 'students' | 'conduct_policy_versions'>,
  tenantId: string,
  studentId: string,
  sanctionType: string,
  now: Date = new Date(),
): Promise<void> {
  const student = await prisma.students.findFirst({
    where: { id: studentId, tenant_id: tenantId, deleted_at: null },
    select: { organization_id: true },
  });
  const policy = student?.organization_id
    ? await prisma.conduct_policy_versions.findFirst({
        where: {
          tenant_id: tenantId,
          organization_id: student.organization_id,
          effective_from: { lte: now },
          OR: [{ effective_until: null }, { effective_until: { gt: now } }],
        },
        orderBy: { effective_from: 'desc' },
        select: { allowed_outcome_types: true },
      })
    : null;
  const allowed = policy?.allowed_outcome_types ?? [];
  runConductGate(() => {
    if (allowed.length === 0) {
      throw new ConductGateError(
        'POLICY_MISSING',
        'Conduct policy does not decide: allowedOutcomeTypes',
      );
    }
    if (!allowed.includes(sanctionType)) {
      throw new ConductGateError(
        'OUTCOME_NOT_PERMITTED',
        'Outcome type is not permitted by the current conduct policy',
      );
    }
  });
}

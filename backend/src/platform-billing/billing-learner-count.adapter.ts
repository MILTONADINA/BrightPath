// P8 67 (PROVISIONAL): the billed learners are those with an active enrolment
// membership at the first moment of the period.
import type { BillingSql } from './billing-database';
import type { ActiveStudentCountPort } from './billing-period.ports';
import type { CountSnapshot, SchoolBillingScope } from './billing-period.types';
import { refuse } from './billing-period.types';
import { instant } from './billing-period-policy.helper';

/**
 * Distinct learners of one school who are members at `cutoff`. Runs on the
 * caller's transaction, so the count is the one the period is opened with.
 * `schoolId` is the school's organization id.
 */
export async function countActiveLearnersAt(
  sql: BillingSql,
  tenantId: string,
  schoolId: string,
  cutoff: string,
): Promise<number> {
  const at = instant(cutoff);
  const result = await sql.query<{ learners: number }>(
    `SELECT count(DISTINCT m.learner_id)::int AS learners
     FROM public.enrolment_memberships m
     JOIN public.students s ON s.tenant_id=m.tenant_id
       AND s.organization_id=m.organization_id AND s.id=m.learner_id
     WHERE m.tenant_id=$1 AND m.organization_id=$2 AND m.status='active'
       AND m.effective_from <= $4::date
       AND (s.deleted_at IS NULL OR s.deleted_at > $3)
       AND NOT EXISTS (SELECT 1 FROM public.enrolment_membership_ends e
         WHERE e.tenant_id=m.tenant_id AND e.organization_id=m.organization_id
           AND e.membership_id=m.id AND e.effective_at <= $3)`,
    [tenantId, schoolId, at, cutoff.slice(0, 10)],
  );
  const learners = result.rows[0]?.learners;
  if (typeof learners !== 'number') refuse('BILLING_COUNT_UNVERIFIABLE');
  return learners;
}

export class MembershipLearnerCount implements ActiveStudentCountPort {
  async count(
    scope: SchoolBillingScope,
    cutoff: string,
    sql: BillingSql,
  ): Promise<CountSnapshot> {
    return {
      count: await countActiveLearnersAt(
        sql,
        scope.tenantId,
        scope.schoolId,
        cutoff,
      ),
      cutoff,
      sourceVersion: 'enrolment-memberships-v1',
      evidenceRef: `enrolment-memberships:${scope.schoolId}:${cutoff}`,
    };
  }
}

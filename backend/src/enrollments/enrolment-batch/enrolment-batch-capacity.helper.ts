import { Prisma } from '@prisma/client';
import type { EnrolmentBatchContext } from './enrolment-batch-item.helper';

export interface EnrolmentCapacitySnapshot {
  capacity: number;
  active: number;
}

/** Diagnostic snapshot only, not a second capacity rule. The canonical membership
 * trigger remains the decider. Take its SAME transaction lock before counting,
 * so the retained snapshot describes the seat decision, not validation-time data.
 */
export async function enrolmentCapacitySnapshot(
  tx: Prisma.TransactionClient,
  ctx: EnrolmentBatchContext,
): Promise<EnrolmentCapacitySnapshot | null> {
  const cohorts = await tx.$queryRaw<{ cohort_key: string }[]>(Prisma.sql`
    SELECT cohort_key FROM public.academic_cohort_versions
     WHERE id = ${ctx.cohortVersionId}::uuid
       AND tenant_id = ${ctx.tenantId}::uuid
       AND organization_id = ${ctx.organizationId}::uuid`);
  const cohort = cohorts[0];
  if (!cohort) return null;
  await tx.$executeRaw(Prisma.sql`
    SELECT pg_advisory_xact_lock(hashtext(
      'academic_cohort:' || ${ctx.tenantId}::text || ':' || ${cohort.cohort_key}::text
    ))`);
  const snapshots = await tx.$queryRaw<EnrolmentCapacitySnapshot[]>(Prisma.sql`
    SELECT c.capacity, (
      SELECT count(*)::integer FROM public.enrolment_memberships m
      JOIN public.academic_cohort_versions v ON v.id = m.cohort_version_id
       AND v.tenant_id = m.tenant_id AND v.organization_id = m.organization_id
      WHERE m.tenant_id = ${ctx.tenantId}::uuid
        AND m.organization_id = ${ctx.organizationId}::uuid
        AND v.cohort_key = ${cohort.cohort_key}::uuid AND m.status = 'active'
        AND NOT EXISTS (
          SELECT 1 FROM public.enrolment_membership_ends e
           WHERE e.tenant_id = m.tenant_id
             AND e.organization_id = m.organization_id
             AND e.membership_id = m.id)
    ) AS active FROM public.academic_cohort_versions c
    WHERE c.tenant_id = ${ctx.tenantId}::uuid
      AND c.organization_id = ${ctx.organizationId}::uuid
      AND c.cohort_key = ${cohort.cohort_key}::uuid AND c.status = 'published'`);
  return snapshots[0] ?? null;
}

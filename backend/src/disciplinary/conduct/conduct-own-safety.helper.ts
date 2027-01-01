import { schoolMember } from '../../approver-grants/approver-grants-read.helper';
import type { PrismaService } from '../../prisma/prisma.service';
import { isLearner } from './conduct-learner.helper';
import { withReviewState } from './conduct-measure-review.helper';

/** A person has at most this many live responsibilities read at one school. */
const MAX_OWN = 100;

/**
 * FR-029 / FR-031: the caller's responsibilities that are current at one
 * school: approved, not ended, for a measure still in force, while the person
 * is a member of that school and not a learner.
 */
export async function currentResponsibilities(
  prisma: PrismaService,
  tenantId: string,
  school: string,
  personId: string,
  now: Date = new Date(),
): Promise<string[]> {
  const held = await prisma.conduct_assignment_proposals.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: school,
      subject_user_id: personId,
      kind: 'MEASURE',
      approved_at: { not: null },
      ended_at: null,
    },
    select: { id: true, measure_id: true },
    orderBy: { id: 'asc' },
    take: MAX_OWN,
  });
  if (!held.length) return [];
  if (await isLearner(prisma, tenantId, personId)) return [];
  if (!(await schoolMember(prisma, tenantId, school, personId))) return [];
  const measures = await prisma.conduct_protective_measures.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: school,
      id: { in: held.map((row) => row.measure_id as string) },
    },
    take: held.length,
  });
  const views = await withReviewState(prisma, tenantId, school, measures, now);
  const inForce = new Set(
    views
      .filter((v) => v.status !== 'ended' && new Date(v.expires_at) > now)
      .map((v) => v.id),
  );
  return held
    .filter((row) => inForce.has(row.measure_id as string))
    .map((row) => row.id);
}

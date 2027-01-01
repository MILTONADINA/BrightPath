/**
 * Feature 30 FR-100 (INV-AUTHZ-616, PROVISIONAL): the one reading of "who holds
 * this record by relationship". The route guard, the reads and the capability
 * publication all call it. No role row and no grant is read.
 */
import { LIVE_LEARNER_WHERE } from '../common/guards/live-learner';
import { identityRelationshipsEnabled } from '../identity/learner-relationship-live-set.helper';
import {
  LIVE_SET_MAX_ROWS,
  resolvePrincipalParties,
} from '../identity/learner-relationship-live-set.helper';
import {
  GUARDIAN_PATH_PROJECTION,
  narrowLearnersForPath,
  purposesProjecting,
} from '../identity/learner-relationship-path-narrowing.helper';
import type { PrismaService } from '../prisma/prisma.service';
import { PayloadTooLargeException } from '@nestjs/common';

export interface RelationshipHolder {
  tenantId: string;
  actorId: string;
  /** The school the session acts in; it narrows every read when present. */
  schoolId: string | null;
}

export interface HeldLearner {
  id: string;
  organization_id: string;
  first_name: string;
  last_name: string;
  admission_number: string;
}

type Env = Readonly<Record<string, string | undefined>>;

type Reader = Pick<
  PrismaService,
  'students' | 'guardians' | 'learner_relationships' | 'organizations'
>;

const SELECT = {
  id: true,
  organization_id: true,
  first_name: true,
  last_name: true,
  admission_number: true,
} as const;

const inSchool = (holder: RelationshipHolder) =>
  holder.schoolId ? { organization_id: holder.schoolId } : {};

/** The active learner rows bound to the caller's own account. */
export async function ownLearners(
  prisma: Pick<PrismaService, 'students'>,
  holder: RelationshipHolder,
): Promise<HeldLearner[]> {
  if (!holder.tenantId || !holder.actorId) return [];
  return prisma.students.findMany({
    where: {
      tenant_id: holder.tenantId,
      profile_id: holder.actorId,
      ...inSchool(holder),
      ...LIVE_LEARNER_WHERE,
    },
    select: SELECT,
    orderBy: { id: 'asc' },
    take: 100,
  });
}

/**
 * The active learners the caller is a live guardian of, ordered by id. With the
 * relationship model off no relationship is live (the legacy link has no ended
 * or disputed state). `only` narrows to one learner named by the request.
 */
export async function guardedLearners(
  prisma: Reader,
  holder: RelationshipHolder,
  only?: string,
  env: Env = process.env,
): Promise<HeldLearner[]> {
  const { tenantId, actorId } = holder;
  if (!identityRelationshipsEnabled(env) || !tenantId || !actorId) return [];
  const parties = await resolvePrincipalParties(prisma, tenantId, actorId);
  if (parties.length === 0) return [];
  const rows = await prisma.learner_relationships.findMany({
    where: {
      tenant_id: tenantId,
      ...inSchool(holder),
      ...(only ? { learner_id: only } : {}),
      purpose: { in: purposesProjecting(GUARDIAN_PATH_PROJECTION) },
      state: { in: ['active', 'narrowed'] },
      OR: parties.map((party) => ({
        party_type: party.party_type,
        party_id: party.party_id,
      })),
    },
    select: { learner_id: true, organization_id: true },
    orderBy: [{ learner_id: 'asc' }, { id: 'asc' }],
    take: LIVE_SET_MAX_ROWS + 1,
  });
  // Fail closed rather than answer from a truncated set.
  if (rows.length > LIVE_SET_MAX_ROWS) {
    throw new PayloadTooLargeException(
      'The learner relationship live set exceeded its ceiling',
    );
  }
  if (rows.length === 0) return [];
  const learners = await prisma.students.findMany({
    where: {
      tenant_id: tenantId,
      id: { in: [...new Set(rows.map((row) => row.learner_id))] },
      ...inSchool(holder),
      ...LIVE_LEARNER_WHERE,
    },
    select: SELECT,
    orderBy: { id: 'asc' },
    take: LIVE_SET_MAX_ROWS,
  });
  // The effective interval and the purpose are decided by the guardian routes'
  // own rule, school by school: a link filed elsewhere opens nothing.
  const bySchool = new Map<string, string[]>();
  for (const learner of learners) {
    const ids = bySchool.get(learner.organization_id) ?? [];
    bySchool.set(learner.organization_id, [...ids, learner.id]);
  }
  const live = new Set<string>();
  for (const [school, ids] of bySchool) {
    const kept = await narrowLearnersForPath(
      prisma,
      tenantId,
      [school],
      actorId,
      ids,
      GUARDIAN_PATH_PROJECTION,
      { env },
    );
    kept.forEach((id) => live.add(id));
  }
  return learners.filter((learner) => live.has(learner.id));
}

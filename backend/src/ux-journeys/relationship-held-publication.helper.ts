/**
 * Feature 30 FR-102 (INV-AUTHZ-616, PROVISIONAL): a relationship-held id is
 * published to the person's own session only while the resolver the routes use
 * finds a live relationship now. Presentation only: every route asks again.
 */
import { RELATIONSHIP_HELD_OPERATION_IDS } from '../auth/role-grants/relationship-held-operations.catalogue';
import { isReleaseRestrictedRuntime } from '../common/guards/release-admission.guard';
import {
  guardedLearners,
  ownLearners,
} from '../own-records/relationship-held.resolver';
import type { PrismaService } from '../prisma/prisma.service';

const [OWN_FEES, CHILD_FEES] = RELATIONSHIP_HELD_OPERATION_IDS;

const restricted = () => isReleaseRestrictedRuntime(process.env);

/** The ids this module can publish; none in a release-restricted runtime. */
export function relationshipHeldVocabulary(): string[] {
  return restricted() ? [] : [...RELATIONSHIP_HELD_OPERATION_IDS];
}

export async function relationshipHeldPublishedTo(
  prisma: PrismaService,
  tenantId: string,
  actingSchoolId: string | null,
  actorId: string,
): Promise<string[]> {
  if (restricted() || !tenantId || !actorId) return [];
  const holder = { tenantId, actorId, schoolId: actingSchoolId };
  try {
    const [own, children] = await Promise.all([
      ownLearners(prisma, holder),
      guardedLearners(prisma, holder),
    ]);
    return [
      ...(own.length ? [OWN_FEES] : []),
      ...(children.length ? [CHILD_FEES] : []),
    ];
  } catch {
    // Display only: a read that fails shows no entry.
    return [];
  }
}

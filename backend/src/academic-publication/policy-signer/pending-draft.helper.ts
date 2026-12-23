import { PrismaService } from '../../prisma/prisma.service';
import type { AcademicPolicyActor } from '../academic-publication-policy-actor.helper';
import { policyScope } from './policy-write.helper';

/**
 * PPS-4: the newest draft of the actor's own school that can still be signed,
 * so a second holder reviews exactly what they would sign. One read: the newest
 * unsuperseded version is either that draft or the signed policy, so a sign
 * that lands meanwhile cannot surface a signed row as pending.
 */
export async function findPendingDraft(
  prisma: PrismaService,
  actor: AcademicPolicyActor,
) {
  const newest = await prisma.academic_publication_policies.findFirst({
    where: { ...policyScope(actor), superseded_at: null },
    orderBy: { version: 'desc' },
  });
  return {
    draft:
      newest && !newest.signed_at
        ? { ...newest, drafted_by_you: newest.drafted_by === actor.actorId }
        : null,
  };
}

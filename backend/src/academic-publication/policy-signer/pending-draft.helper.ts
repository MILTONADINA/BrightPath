import { PrismaService } from '../../prisma/prisma.service';
import type { AcademicPolicyActor } from '../academic-publication-policy-actor.helper';
import { policyScope } from './policy-write.helper';

/**
 * PPS-4: the newest draft of the actor's own school that can still be signed,
 * so a second holder reviews exactly what they would sign.
 */
export async function findPendingDraft(
  prisma: PrismaService,
  actor: AcademicPolicyActor,
) {
  const signed = await prisma.academic_publication_policies.findFirst({
    where: {
      ...policyScope(actor),
      signed_at: { not: null },
      superseded_at: null,
    },
    orderBy: { version: 'desc' },
  });
  // Newer than the signed version, so never a signed row.
  const draft = await prisma.academic_publication_policies.findFirst({
    where: {
      ...policyScope(actor),
      superseded_at: null,
      version: { gt: signed?.version ?? 0 },
    },
    orderBy: { version: 'desc' },
  });
  return {
    draft: draft
      ? { ...draft, drafted_by_you: draft.drafted_by === actor.actorId }
      : null,
  };
}

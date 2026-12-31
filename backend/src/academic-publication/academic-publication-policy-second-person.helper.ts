/**
 * PPS-1..PPS-4 (feature 01, audit J004; PROVISIONAL): the person who drafted a
 * school publication policy never signs it. The drafter is the actor of the
 * draft's durable intent, written in the drafting transaction.
 */
import { Prisma } from '@prisma/client';
import { DomainException, ErrorCode } from '../common/errors';
import type { AcademicPolicyActor } from './academic-publication-policy-actor.helper';

type Db = Pick<
  Prisma.TransactionClient,
  'academic_publication_policies' | 'academic_publication_intents'
>;

/** Raised before any write, so the refusal is a proven no-effect outcome. */
export class PolicySignerRefusalException extends DomainException {
  readonly provenNoEffect = true as const;
}

function scope(actor: AcademicPolicyActor) {
  return { tenant_id: actor.tenantId, organization_id: actor.organizationId };
}

async function drafterOf(
  db: Db,
  actor: AcademicPolicyActor,
  policyId: string,
): Promise<string | null> {
  const intent = await db.academic_publication_intents.findFirst({
    where: {
      ...scope(actor),
      operation_id: 'academic.policy.draft',
      result_ref: policyId,
    },
    select: { actor_id: true },
  });
  return intent?.actor_id ?? null;
}

/** PPS-2 and PPS-3. */
export async function assertSecondPerson(
  db: Db,
  actor: AcademicPolicyActor,
  policyId: string,
): Promise<void> {
  const drafter = await drafterOf(db, actor, policyId);
  if (!drafter) {
    throw new PolicySignerRefusalException(
      ErrorCode.ACADEMIC_POLICY_DRAFTER_UNRECORDED,
      'This draft has no recorded drafter; draft the policy again before signing',
    );
  }
  if (drafter === actor.actorId) {
    throw new PolicySignerRefusalException(
      ErrorCode.ACADEMIC_POLICY_SELF_SIGN_FORBIDDEN,
      'The person who drafted a policy cannot sign it; another holder of the policy capability must sign',
    );
  }
}

/**
 * PPS-4: the newest draft of the actor's own school that can still be signed.
 * One read: the newest unsuperseded version is either that draft or the signed
 * policy, so a sign landing meanwhile cannot surface a signed row as pending.
 */
export async function findPendingDraft(db: Db, actor: AcademicPolicyActor) {
  const newest = await db.academic_publication_policies.findFirst({
    where: { ...scope(actor), superseded_at: null },
    orderBy: { version: 'desc' },
  });
  if (!newest || newest.signed_at) return { draft: null };
  const drafter = await drafterOf(db, actor, newest.id);
  return {
    draft: {
      ...newest,
      drafted_by: drafter,
      drafted_by_you: drafter === actor.actorId,
    },
  };
}

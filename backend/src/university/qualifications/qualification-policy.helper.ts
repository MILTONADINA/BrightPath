import { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import { writeAuditWithFact } from '../../audit/integrity/audit-legacy-with-fact.helper';
import { lockApproverSchool } from '../../approver-grants/approver-grants-clock.helper';
import {
  QualificationApproverPort,
  requireApprover,
  requireProgramme,
} from './qualification-authority.helper';
import {
  assertEvidence,
  canonical,
  conflict,
  refuse,
  reviewedContent,
  type PolicyInput,
  type PublishPolicyInput,
  type QualificationScope,
} from './qualification-contract';

/** What a draft and a publication both require of the content and the actor. */
async function admitPolicy(
  tx: Prisma.TransactionClient,
  approvers: QualificationApproverPort,
  scope: QualificationScope,
  actorId: string,
  input: PolicyInput,
): Promise<void> {
  assertEvidence(input.reason, input.evidence);
  if (
    input.codes.length < 1 ||
    input.codes.length > 100 ||
    input.codes.some((c) => !c.trim()) ||
    new Set(input.codes).size !== input.codes.length
  )
    refuse('QUALIFICATION_POLICY_INVALID');
  await requireProgramme(tx, scope, input.family, input.programme_id);
  await requireApprover(
    approvers,
    tx,
    scope,
    `${input.family}.policy`,
    actorId,
  );
}

/** A new version starts no earlier than now and follows the published one. */
async function assertNextVersion(
  tx: Prisma.TransactionClient,
  scope: QualificationScope,
  input: PolicyInput,
  now: Date,
): Promise<void> {
  if (input.effective_from < now) refuse('QUALIFICATION_POLICY_INVALID');
  const prior = await tx.university_qualification_policies.findFirst({
    where: {
      ...scope,
      family: input.family,
      programme_id: input.programme_id,
    },
    orderBy: { version: 'desc' },
  });
  if (
    input.version !== (prior?.version ?? 0) + 1 ||
    input.supersedes_id !== (prior?.id ?? null)
  )
    conflict();
}

const policyData = (
  scope: QualificationScope,
  actorId: string,
  input: PolicyInput,
  request: string,
) => ({
  ...scope,
  family: input.family,
  programme_id: input.programme_id,
  version: input.version,
  supersedes_id: input.supersedes_id,
  codes: input.codes,
  effective_from: input.effective_from,
  effective_to: input.effective_to,
  reason: input.reason,
  intent_id: input.intent_id,
  actor_id: actorId,
  evidence: input.evidence.map((e) => ({ ...e })),
  request,
});

/** The first of the two people: writes what another approver may publish. */
export async function draftQualificationPolicy(
  tx: Prisma.TransactionClient,
  approvers: QualificationApproverPort,
  scope: QualificationScope,
  actorId: string,
  input: PolicyInput,
  now: Date,
) {
  await admitPolicy(tx, approvers, scope, actorId, input);
  const request = canonical({ input, actor: actorId });
  const replay = await tx.university_qualification_policy_drafts.findFirst({
    where: { ...scope, intent_id: input.intent_id },
  });
  if (replay) {
    if (replay.request !== request) conflict();
    return replay;
  }
  await assertNextVersion(tx, scope, input, now);
  const row = await tx.university_qualification_policy_drafts.create({
    data: policyData(scope, actorId, input, request),
  });
  await qualificationAudit(tx, scope, actorId, row.id, 'policy_drafted');
  return row;
}

/** Published-policy append pattern: university-research-progress-rule.service.ts:58-75.
 * Nobody publishes their own draft.
 */
export async function publishQualificationPolicy(
  tx: Prisma.TransactionClient,
  approvers: QualificationApproverPort,
  scope: QualificationScope,
  actorId: string,
  input: PublishPolicyInput,
  now: Date,
) {
  await admitPolicy(tx, approvers, scope, actorId, input);
  const request = canonical({ input, actor: actorId });
  const replay = await tx.university_qualification_policies.findFirst({
    where: { ...scope, intent_id: input.intent_id },
  });
  if (replay) {
    if (replay.request !== request) conflict();
    return replay;
  }
  await assertNextVersion(tx, scope, input, now);
  if (!input.draft_id) refuse('QUALIFICATION_DRAFT_REQUIRED');
  const draft = await tx.university_qualification_policy_drafts.findFirst({
    where: {
      ...scope,
      family: input.family,
      programme_id: input.programme_id,
      id: input.draft_id,
    },
  });
  if (!draft) refuse('QUALIFICATION_DRAFT_REQUIRED');
  if (draft.actor_id.toLowerCase() === actorId.toLowerCase())
    refuse('QUALIFICATION_SELF_APPROVAL_REFUSED');
  if (reviewedContent(draft) !== reviewedContent(input)) conflict();
  const row = await tx.university_qualification_policies.create({
    data: {
      ...policyData(scope, actorId, input, request),
      draft_id: draft.id,
    },
  });
  await qualificationAudit(tx, scope, actorId, row.id, 'policy_published');
  return row;
}

export async function qualificationAudit(
  tx: Prisma.TransactionClient,
  scope: QualificationScope,
  actor: string,
  id: string,
  event: string,
): Promise<void> {
  await writeAuditWithFact(tx, {
    data: {
      tenant_id: scope.tenant_id,
      school_id: scope.organization_id,
      user_id: actor,
      action: `university.qualification.${event}`,
      resource_type: 'university_qualification',
      resource_id: id,
      status: 'success',
    },
  });
}

/** Read committed, serialized per school by the grant lock taken first: the
 * approver check then sees every committed revocation, and each later
 * statement sees what the previous lock holder wrote.
 */
export async function qualificationTransaction<T>(
  prisma: PrismaService,
  scope: QualificationScope,
  run: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  return prisma
    .$transaction(
      async (tx) => {
        await lockApproverSchool(tx, scope.tenant_id, scope.organization_id);
        return run(tx);
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
    )
    .catch(retryableConflict);
}

/** A duplicate, a serialization loss, or a school lock wait that outlived the
 * transaction (P2028): nothing was written, the caller reads and tries again.
 */
export function retryableConflict(error: unknown): never {
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    ['P2002', 'P2028', 'P2034'].includes(error.code)
  )
    conflict();
  throw error;
}

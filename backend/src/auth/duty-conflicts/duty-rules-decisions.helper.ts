import { type Prisma } from '@prisma/client';
import { type DutyRuleAuthority } from './duty-rule-authority.port';
import { assertMayPublish } from './duty-rules-access.helper';
import {
  denied,
  digestOf,
  notFound,
  replay,
  stale,
} from './duty-rules.rules.helper';
import {
  type DutyRuleActor,
  type DutyRuleRepository,
  type DutyRuleScope,
} from './duty-rules.types';

/**
 * The two decisions on a draft (feature 82 FR-016). The caller has already
 * checked the actor's standing, on the transaction `repo` writes through.
 */
export async function approveDutyDraft(
  repo: DutyRuleRepository,
  actor: DutyRuleActor,
  draftId: string,
  input: { intent_id: string },
) {
  const digest = digestOf([actor.principalId, draftId]);
  const prior = await repo.findApprovalByIntent(input.intent_id);
  if (prior) return replay(prior, digest);
  const draft = (await repo.findDraft(draftId)) ?? notFound();
  if (draft.drafted_by === actor.principalId) denied('OWN_DRAFT');
  await assertCurrent(repo, draftId, draft.base_version);
  if (await repo.findApproval(draftId)) stale('ALREADY_APPROVED');
  const row = await repo.insertApproval({
    draft_id: draftId,
    drafted_by: draft.drafted_by,
    approved_by: actor.principalId,
    intent_id: input.intent_id,
    request_digest: digest,
  });
  if (row) return { ...row, replayed: false };
  const winner = await repo.findApprovalByIntent(input.intent_id);
  return winner ? replay(winner, digest) : stale('CONCURRENT_WRITE');
}

export interface PublishDecision {
  authority: DutyRuleAuthority;
  repo: DutyRuleRepository;
  tx: Prisma.TransactionClient;
  actor: DutyRuleActor;
  scope: DutyRuleScope;
}

export async function publishDutyDraft(
  { authority, repo, tx, actor, scope }: PublishDecision,
  draftId: string,
  input: { intent_id: string; effective_from?: string },
) {
  const digest = digestOf([
    actor.principalId,
    draftId,
    input.effective_from ?? null,
  ]);
  const prior = await repo.findPublicationByIntent(input.intent_id);
  if (prior) return replay(prior, digest);
  const draft = (await repo.findDraft(draftId)) ?? notFound();
  const approval = (await repo.findApproval(draftId)) ?? stale('NOT_APPROVED');
  await assertMayPublish(authority, actor, scope, draft, approval, tx);
  await assertCurrent(repo, draftId, draft.base_version);
  const row = await repo.insertPublication({
    draft_id: draftId,
    drafted_by: draft.drafted_by,
    approved_by: approval.approved_by,
    version_no: draft.base_version + 1,
    published_by: actor.principalId,
    effective_from: input.effective_from
      ? new Date(input.effective_from)
      : null,
    intent_id: input.intent_id,
    request_digest: digest,
  });
  if (row) return { ...row, replayed: false };
  const winner = await repo.findPublicationByIntent(input.intent_id);
  return winner ? replay(winner, digest) : stale('CONCURRENT_WRITE');
}

async function assertCurrent(
  repo: DutyRuleRepository,
  id: string,
  base: number,
) {
  if (base !== (await repo.latestVersionNo())) stale('BASE_VERSION');
  const [latest] = await repo.listDrafts({ take: 1 });
  if (latest?.id !== id) stale('NEWER_DRAFT');
}

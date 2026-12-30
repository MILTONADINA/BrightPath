import type { Prisma } from '@prisma/client';
import type {
  NamedLifecycleEndDto,
  NamedLifecycleIntentDto,
  NamedLifecyclePageQueryDto,
} from '../approver-grants/named-lifecycle.dto';
import {
  keysetPage,
  recordNotFound,
  replayed,
  staleVersion,
  type NamedLifecycleActor,
} from '../approver-grants/named-lifecycle.helper';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import type { SecurityRetentionPolicyDraftDto } from './dto/security-retention-policy.dto';

export const FAMILY = 'security.retention_policy';

type Row = Prisma.security_retention_policiesGetPayload<object>;
type DraftRow = Prisma.security_retention_policy_draftsGetPayload<object>;

const view = (row: Row) => ({
  id: row.id,
  organization_id: row.organization_id,
  version: row.version,
  record_kind: row.record_kind,
  retention_class: row.retention_class,
  period_days: row.period_days,
  published_by: row.created_by,
  created_at: row.created_at.toISOString(),
});

const draftView = (row: DraftRow) => ({
  id: row.id,
  organization_id: row.organization_id,
  base_version: row.base_version,
  record_kind: row.record_kind,
  retention_class: row.retention_class,
  period_days: row.period_days,
  drafted_by: row.drafted_by,
  created_at: row.created_at.toISOString(),
});

export type SchoolScope = { tenant_id: string; organization_id: string };

export async function draftIn(
  tx: Prisma.TransactionClient,
  scope: SchoolScope,
  actor: NamedLifecycleActor,
  dto: SecurityRetentionPolicyDraftDto,
  digest: string,
) {
  const prior = replayed(
    await tx.security_retention_policy_drafts.findFirst({
      where: { ...scope, drafted_by: actor.actorId, intent_id: dto.intent_id },
    }),
    digest,
  );
  if (prior) return draftView(prior);
  const head = await tx.security_retention_policies.findFirst({
    where: {
      ...scope,
      record_kind: dto.record_kind,
      retention_class: dto.retention_class,
    },
    orderBy: { version: 'desc' },
    select: { version: true },
  });
  const row = await tx.security_retention_policy_drafts.create({
    data: {
      ...scope,
      record_kind: dto.record_kind,
      retention_class: dto.retention_class,
      period_days: dto.period_days,
      base_version: head?.version ?? 0,
      drafted_by: actor.actorId,
      intent_id: dto.intent_id,
      request_digest: digest,
    },
  });
  return draftView(row);
}

export async function publishIn(
  tx: Prisma.TransactionClient,
  scope: SchoolScope,
  approvers: NamedApproverService,
  actor: NamedLifecycleActor,
  draftId: string,
  dto: NamedLifecycleIntentDto,
  digest: string,
) {
  const prior = replayed(
    await tx.security_retention_policy_decisions.findFirst({
      where: { ...scope, decided_by: actor.actorId, intent_id: dto.intent_id },
    }),
    digest,
  );
  if (prior) return view(await policyIn(tx, scope, prior.policy_id));
  const draft = await tx.security_retention_policy_drafts.findFirst({
    where: { ...scope, id: draftId },
  });
  if (!draft) throw recordNotFound();
  await approvers.requireNamedApproverForWork(
    scope.organization_id,
    FAMILY,
    actor.actorId,
    [draft.drafted_by],
    tx,
  );
  const head = await tx.security_retention_policies.findFirst({
    where: {
      ...scope,
      record_kind: draft.record_kind,
      retention_class: draft.retention_class,
    },
    orderBy: { version: 'desc' },
    select: { version: true },
  });
  if ((head?.version ?? 0) !== draft.base_version) throw staleVersion();
  const row = await tx.security_retention_policies.create({
    data: {
      ...scope,
      record_kind: draft.record_kind,
      retention_class: draft.retention_class,
      period_days: draft.period_days,
      version: draft.base_version + 1,
      created_by: actor.actorId,
    },
  });
  await tx.security_retention_policy_decisions.create({
    data: {
      ...scope,
      draft_id: draft.id,
      policy_id: row.id,
      decided_by: actor.actorId,
      intent_id: dto.intent_id,
      request_digest: digest,
    },
  });
  return view(row);
}

export async function endIn(
  tx: Prisma.TransactionClient,
  scope: SchoolScope,
  actor: NamedLifecycleActor,
  policyId: string,
  dto: NamedLifecycleEndDto,
  digest: string,
) {
  const done = await tx.security_retention_policy_ends.findFirst({
    where: { ...scope, policy_id: policyId },
  });
  if (done) {
    if (done.intent_id !== dto.intent_id || done.ended_by !== actor.actorId)
      throw staleVersion();
    replayed(done, digest);
    return endView(done);
  }
  const current = await policyIn(tx, scope, policyId);
  const head = await tx.security_retention_policies.findFirst({
    where: {
      ...scope,
      record_kind: current.record_kind,
      retention_class: current.retention_class,
    },
    orderBy: { version: 'desc' },
    select: { id: true },
  });
  if (head?.id !== current.id) throw staleVersion();
  return endView(
    await tx.security_retention_policy_ends.create({
      data: {
        ...scope,
        policy_id: current.id,
        ended_by: actor.actorId,
        reason: dto.reason,
        intent_id: dto.intent_id,
        request_digest: digest,
      },
    }),
  );
}

export async function listIn(
  tx: Prisma.TransactionClient,
  scope: SchoolScope,
  query: NamedLifecyclePageQueryDto,
) {
  const rows = await tx.security_retention_policies.findMany({
    where: { ...scope, ...(query.after ? { id: { gt: query.after } } : {}) },
    orderBy: { id: 'asc' },
    take: query.limit + 1,
  });
  const page = keysetPage(rows, query.limit);
  const ended = await tx.security_retention_policy_ends.findMany({
    where: { ...scope, policy_id: { in: page.data.map((r) => r.id) } },
    select: { policy_id: true },
    take: query.limit,
  });
  const gone = new Set(ended.map((r) => r.policy_id));
  return {
    data: page.data.map((r) => ({ ...view(r), ended: gone.has(r.id) })),
    meta: page.meta,
  };
}

export async function listDraftsIn(
  tx: Prisma.TransactionClient,
  scope: SchoolScope,
  query: NamedLifecyclePageQueryDto,
) {
  const rows = await tx.security_retention_policy_drafts.findMany({
    where: { ...scope, ...(query.after ? { id: { gt: query.after } } : {}) },
    orderBy: { id: 'asc' },
    take: query.limit + 1,
  });
  const page = keysetPage(rows, query.limit);
  return { data: page.data.map(draftView), meta: page.meta };
}

async function policyIn(
  tx: Prisma.TransactionClient,
  scope: { tenant_id: string; organization_id: string },
  id: string,
): Promise<Row> {
  const row = await tx.security_retention_policies.findFirst({
    where: { ...scope, id },
  });
  if (!row) throw recordNotFound();
  return row;
}

function endView(row: {
  policy_id: string;
  ended_by: string;
  reason: string;
  created_at: Date;
}) {
  return {
    policy_id: row.policy_id,
    ended_by: row.ended_by,
    reason: row.reason,
    created_at: row.created_at.toISOString(),
  };
}

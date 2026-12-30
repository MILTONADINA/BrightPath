import type { Prisma } from '@prisma/client';
import type {
  NamedLifecycleEndDto,
  NamedLifecycleIntentDto,
  NamedLifecyclePageQueryDto,
} from '../../approver-grants/named-lifecycle.dto';
import {
  keysetPage,
  recordNotFound,
  replayed,
  staleVersion,
  type NamedLifecycleActor,
} from '../../approver-grants/named-lifecycle.helper';
import { NamedApproverService } from '../../approver-grants/named-approver.service';
import type { AdmissionsLeadPolicyDraftDto } from './admissions-lead-policy.dto';

export const FAMILY = 'admissions.lead_policy';

type Row = Prisma.admission_lead_policiesGetPayload<object>;
type DraftRow = Prisma.admission_lead_policy_draftsGetPayload<object>;

const view = (row: Row) => ({
  id: row.id,
  organization_id: row.organization_id,
  version: row.version,
  purpose: row.purpose,
  allowed_channels: row.allowed_channels,
  notice_version: row.notice_version,
  lawful_basis_ref: row.lawful_basis_ref,
  retention_days: row.retention_days,
  max_pending_leads: row.max_pending_leads,
  published_by: row.published_by,
  created_at: row.created_at.toISOString(),
});

const draftView = (row: DraftRow) => ({
  id: row.id,
  organization_id: row.organization_id,
  base_version: row.base_version,
  purpose: row.purpose,
  allowed_channels: row.allowed_channels,
  notice_version: row.notice_version,
  lawful_basis_ref: row.lawful_basis_ref,
  retention_days: row.retention_days,
  max_pending_leads: row.max_pending_leads,
  drafted_by: row.drafted_by,
  created_at: row.created_at.toISOString(),
});

export type SchoolScope = { tenant_id: string; organization_id: string };

export async function draftIn(
  tx: Prisma.TransactionClient,
  scope: SchoolScope,
  actor: NamedLifecycleActor,
  dto: AdmissionsLeadPolicyDraftDto,
  digest: string,
) {
  const prior = replayed(
    await tx.admission_lead_policy_drafts.findFirst({
      where: { ...scope, drafted_by: actor.actorId, intent_id: dto.intent_id },
    }),
    digest,
  );
  if (prior) return draftView(prior);
  const head = await tx.admission_lead_policies.findFirst({
    where: { ...scope, purpose: dto.purpose },
    orderBy: { version: 'desc' },
    select: { version: true },
  });
  const row = await tx.admission_lead_policy_drafts.create({
    data: {
      ...scope,
      purpose: dto.purpose,
      allowed_channels: dto.allowed_channels,
      notice_version: dto.notice_version,
      lawful_basis_ref: dto.lawful_basis_ref,
      retention_days: dto.retention_days,
      max_pending_leads: dto.max_pending_leads,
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
    await tx.admission_lead_policy_decisions.findFirst({
      where: { ...scope, decided_by: actor.actorId, intent_id: dto.intent_id },
    }),
    digest,
  );
  if (prior) return view(await policyIn(tx, scope, prior.policy_id));
  const draft = await tx.admission_lead_policy_drafts.findFirst({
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
  const head = await tx.admission_lead_policies.findFirst({
    where: { ...scope, purpose: draft.purpose },
    orderBy: { version: 'desc' },
    select: { version: true },
  });
  if ((head?.version ?? 0) !== draft.base_version) throw staleVersion();
  const row = await tx.admission_lead_policies.create({
    data: {
      ...scope,
      purpose: draft.purpose,
      allowed_channels: draft.allowed_channels,
      notice_version: draft.notice_version,
      lawful_basis_ref: draft.lawful_basis_ref,
      retention_days: draft.retention_days,
      max_pending_leads: draft.max_pending_leads,
      version: draft.base_version + 1,
      published_by: actor.actorId,
    },
  });
  await tx.admission_lead_policy_decisions.create({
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
  const done = await tx.admission_lead_policy_ends.findFirst({
    where: { ...scope, policy_id: policyId },
  });
  if (done) {
    if (done.intent_id !== dto.intent_id || done.ended_by !== actor.actorId)
      throw staleVersion();
    replayed(done, digest);
    return endView(done);
  }
  const current = await policyIn(tx, scope, policyId);
  const head = await tx.admission_lead_policies.findFirst({
    where: { ...scope, purpose: current.purpose },
    orderBy: { version: 'desc' },
    select: { id: true },
  });
  if (head?.id !== current.id) throw staleVersion();
  return endView(
    await tx.admission_lead_policy_ends.create({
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
  const rows = await tx.admission_lead_policies.findMany({
    where: { ...scope, ...(query.after ? { id: { gt: query.after } } : {}) },
    orderBy: { id: 'asc' },
    take: query.limit + 1,
  });
  const page = keysetPage(rows, query.limit);
  const ended = await tx.admission_lead_policy_ends.findMany({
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
  const rows = await tx.admission_lead_policy_drafts.findMany({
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
  const row = await tx.admission_lead_policies.findFirst({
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

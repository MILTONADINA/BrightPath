import type { Prisma, lms_governance_drafts } from '@prisma/client';
import type { LifecycleActor } from '../../lms-lifecycle-scope.service';
import { withValues } from '../lms-governance-entries.helper';
import { draftValues } from './lms-governance-draft-entries.helper';

type Client = Prisma.TransactionClient;

async function inForce(
  client: Client,
  tenantId: string,
  schoolId: string,
  family: string,
) {
  return client.lms_governance_versions.findFirst({
    where: { tenant_id: tenantId, organization_id: schoolId, family },
    orderBy: { version_no: 'desc' },
  });
}

export async function publishedVersion(
  client: Client,
  actor: LifecycleActor,
  family: string,
): Promise<number> {
  const head = await inForce(client, actor.tenantId, actor.schoolId, family);
  return head?.version_no ?? 0;
}

/** One draft with its derived status and what it would replace. */
export async function draftView(client: Client, draft: lms_governance_drafts) {
  const scope = {
    tenant_id: draft.tenant_id,
    organization_id: draft.organization_id,
  };
  const returned = await client.lms_governance_draft_returns.findFirst({
    where: { ...scope, draft_id: draft.id },
  });
  const approved = await client.lms_governance_versions.findFirst({
    where: { ...scope, family: draft.family, source_ref: draft.id },
    select: { id: true },
  });
  const newer = await client.lms_governance_drafts.findFirst({
    where: { ...scope, family: draft.family },
    orderBy: { draft_no: 'desc' },
    select: { id: true },
  });
  const head = await inForce(
    client,
    draft.tenant_id,
    draft.organization_id,
    draft.family,
  );
  const status = returned
    ? 'returned'
    : approved
      ? 'approved'
      : newer?.id !== draft.id || (head?.version_no ?? 0) !== draft.base_version
        ? 'superseded'
        : 'waiting';
  const values = await draftValues(client, draft);
  const current = head ? (await withValues(client, [head]))[0].values : {};
  return {
    id: draft.id,
    draftNo: draft.draft_no,
    baseVersion: draft.base_version,
    state: draft.target_state,
    status,
    reason: draft.reason,
    returnReason: returned?.reason ?? null,
    effectiveTo: draft.effective_to,
    entries: (values.entries ?? []) as object[],
    currentEntries: (current as { entries?: object[] }).entries ?? [],
  };
}

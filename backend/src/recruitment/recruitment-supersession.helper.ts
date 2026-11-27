import type { Prisma } from '@prisma/client';
import {
  RECRUITMENT_REFUSAL,
  supersedeRequisition,
} from './recruitment-policy.helper';
import {
  contentColumns,
  publicationVerdict,
  refusalException,
} from './recruitment-requisition-write.helper';
import type {
  RequisitionActor,
  RequisitionContent,
  RequisitionRow,
} from './recruitment-requisition-model.helper';

/**
 * FR-010: supersession retires the published version (kept, status
 * `superseded`, content untouched) and publishes the successor version in the
 * same transaction. It is the publication verdict for the successor, nothing
 * more: it never submits applications, decides applicants or dispatches
 * outreach (SUPERSESSION_SIDE_EFFECTS). The body is the reviewed content, so
 * the successor's reviewed revision is its first revision.
 */
export async function supersedePublishedRow(
  tx: Prisma.TransactionClient,
  actor: RequisitionActor,
  prior: RequisitionRow,
  content: RequisitionContent,
  approvedPolicy: number | null,
): Promise<RequisitionRow> {
  const step = supersedeRequisition({
    version: prior.version_no,
    status: prior.status,
  });
  if (!step.ok) throw refusalException(step);
  const verdict = publicationVerdict(
    actor,
    {
      tenant_id: prior.tenant_id,
      organization_id: prior.organization_id,
      revision: 1,
      policy_version_no: approvedPolicy,
    },
    content,
    1,
    approvedPolicy,
  );
  if (!verdict.ok) throw refusalException(verdict);

  const retired = await tx.recruitment_requisitions.updateMany({
    where: {
      id: prior.id,
      tenant_id: actor.tenantId,
      organization_id: prior.organization_id,
      status: 'published',
    },
    data: { status: 'superseded', updated_at: new Date() },
  });
  if (retired.count !== 1) {
    throw refusalException({
      ok: false,
      reason: RECRUITMENT_REFUSAL.REQUISITION_NOT_PUBLISHED,
    });
  }
  const now = new Date();
  return tx.recruitment_requisitions.create({
    data: {
      tenant_id: actor.tenantId,
      organization_id: prior.organization_id,
      requisition_key: prior.requisition_key,
      version_no: step.nextVersion ?? prior.version_no + 1,
      revision: 1,
      status: 'published',
      ...contentColumns(content),
      policy_version_no: approvedPolicy,
      created_by_user_id: actor.userId,
      published_by_user_id: actor.userId,
      published_at: now,
    },
  });
}

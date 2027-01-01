import { createHash } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { writeAuditWithFact } from '../../audit/integrity/audit-legacy-with-fact.helper';
import { lockSchoolGrants } from '../../auth/role-grants/role-grant-rules.helper';
import type { PrismaService } from '../../prisma/prisma.service';
import type { GovernedActor } from './lms-governed-authority';
import {
  GOVERNED,
  type GovernedFamily,
  type GovernedRow,
  type GovernedSubject,
} from './lms-governed-records.contract';
import { refuse } from './lms-governed-refusal';

/**
 * The school lock first, then every read. Read Committed, so a change committed
 * during the lock wait is seen.
 */
export function lockedWrite<T>(
  prisma: PrismaService,
  actor: GovernedActor,
  work: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  return prisma.$transaction(
    async (tx) => {
      await lockSchoolGrants(tx, actor.tenantId, actor.schoolId);
      return work(tx);
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
  );
}

/** One fingerprint of person, school, act and content. */
export const digestOf = (
  actor: GovernedActor,
  act: readonly unknown[],
): string =>
  createHash('sha256')
    .update(JSON.stringify([actor.personId, actor.schoolId, ...act]))
    .digest('hex');

export async function replayedRecord(
  tx: Prisma.TransactionClient,
  actor: GovernedActor,
  intentId: string,
  digest: string,
): Promise<GovernedRow | null> {
  const prior: GovernedRow | null = await tx.lms_governed_records.findFirst({
    where: {
      tenant_id: actor.tenantId,
      organization_id: actor.schoolId,
      intent_id: intentId,
    },
    include: { items: true },
  });
  if (prior && prior.request_digest !== digest)
    refuse('LMS.GOVERNED.INTENT_CONFLICT');
  return prior;
}

export const subjectOf = (row: GovernedRow): GovernedSubject => ({
  contributionId: row.contribution_id ?? undefined,
  planKey: row.plan_key ?? undefined,
  policyRef: row.policy_ref ?? undefined,
  items: row.items?.length
    ? row.items.map((item) => ({
        kind: item.item_kind,
        contributionId: item.contribution_id,
      }))
    : undefined,
  profileId: row.profile_id ?? undefined,
  proofKind: row.proof_kind ?? undefined,
  receiptRef: row.receipt_ref ?? undefined,
});

/** Appends one record, its items and its audit fact in the caller's transaction. */
export async function appendRecord(
  tx: Prisma.TransactionClient,
  actor: GovernedActor,
  family: GovernedFamily,
  subject: GovernedSubject,
  data: Pick<
    Prisma.lms_governed_recordsUncheckedCreateInput,
    | 'stage'
    | 'chain_id'
    | 'version_no'
    | 'action'
    | 'reason'
    | 'drafter_id'
    | 'publisher_id'
    | 'draft_id'
    | 'record_ref'
    | 'intent_id'
    | 'request_digest'
  >,
): Promise<GovernedRow> {
  const operation = GOVERNED[family].operation;
  const scope = {
    tenant_id: actor.tenantId,
    organization_id: actor.schoolId,
    operation_id: operation,
  };
  const row = await tx.lms_governed_records.create({
    data: {
      ...data,
      ...scope,
      family: GOVERNED[family].stored,
      contribution_id: subject.contributionId,
      plan_key: subject.planKey,
      policy_ref: subject.policyRef,
      profile_id: subject.profileId,
      proof_kind: subject.proofKind,
      receipt_ref: subject.receiptRef,
    },
  });
  const items = (subject.items ?? []).map((item) => ({
    item_kind: item.kind,
    contribution_id: item.contributionId,
  }));
  if (items.length)
    await tx.lms_governed_record_items.createMany({
      data: items.map((item) => ({
        ...scope,
        record_id: row.id,
        version_no: row.version_no,
        ...item,
      })),
    });
  await writeAuditWithFact(tx, {
    data: {
      tenant_id: actor.tenantId,
      school_id: actor.schoolId,
      user_id: actor.personId,
      action: `${operation}.${row.stage}`,
      resource_type: 'LmsGovernedRecord',
      resource_id: row.id,
      status: 'success',
    },
  });
  return { ...row, items };
}

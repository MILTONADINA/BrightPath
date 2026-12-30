import type { Prisma } from '@prisma/client';
import {
  MAX_PLAN_ITEMS,
  type GovernedPayload,
} from './lms-governed-projections.helper';
import type { GovernedRow } from './lms-governed-records.contract';

type Items = Pick<Prisma.TransactionClient, 'lms_governed_record_items'>;
export interface ContentScope {
  tenantId: string;
  schoolId: string;
}

/** The typed columns of one record's content. */
export const contentColumns = (payload: GovernedPayload) => ({
  contribution_id: payload.contributionId ?? null,
  hold_ref: payload.holdRef ?? null,
  plan_key: payload.planKey ?? null,
  policy_ref: payload.policyRef ?? null,
  profile_id: payload.profileId ?? null,
  proof_kind: payload.proofKind ?? null,
  receipt_ref: payload.receiptRef ?? null,
  item_count: payload.items?.length ?? 0,
});

/** The child rows of a plan, in the order the drafter gave them. */
export async function storeItems(
  client: Items,
  scope: ContentScope,
  record: { id: string; version_no: number; operation_id: string },
  payload: GovernedPayload,
): Promise<void> {
  if (!payload.items?.length) return;
  await client.lms_governed_record_items.createMany({
    data: payload.items.map((item, position) => ({
      tenant_id: scope.tenantId,
      organization_id: scope.schoolId,
      record_id: record.id,
      version_no: record.version_no,
      operation_id: record.operation_id,
      position,
      item_kind: item.kind,
      contribution_id: item.contributionId,
    })),
  });
}

/** Each record's content, read from its columns and its item rows. */
export async function payloadsOf(
  client: Items,
  scope: ContentScope,
  rows: GovernedRow[],
): Promise<GovernedPayload[]> {
  const planned = rows.filter((row) => row.item_count > 0).map((row) => row.id);
  const items = planned.length
    ? await client.lms_governed_record_items.findMany({
        where: {
          tenant_id: scope.tenantId,
          organization_id: scope.schoolId,
          record_id: { in: planned },
        },
        orderBy: { position: 'asc' },
        take: planned.length * MAX_PLAN_ITEMS,
      })
    : [];
  return rows.map((row) => {
    const columns: [keyof GovernedPayload, string | null][] = [
      ['contributionId', row.contribution_id],
      ['holdRef', row.hold_ref],
      ['planKey', row.plan_key],
      ['policyRef', row.policy_ref],
      ['profileId', row.profile_id],
      ['proofKind', row.proof_kind],
      ['receiptRef', row.receipt_ref],
    ];
    const payload: GovernedPayload = Object.fromEntries(
      columns.filter(([, value]) => value !== null),
    );
    if (row.item_count > 0)
      payload.items = items
        .filter((item) => item.record_id === row.id)
        .map((item) => ({
          kind: item.item_kind,
          contributionId: item.contribution_id,
        }));
    return payload;
  });
}

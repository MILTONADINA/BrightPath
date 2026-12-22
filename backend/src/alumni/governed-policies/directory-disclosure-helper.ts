import type { Prisma } from '@prisma/client';
import { LB08_DIRECTORY_MIN_COHORT_FLOOR } from '../../common/graph-alumni-directory-mentorship-policy-helper';
import { unavailable } from './governed-policy-helper';
import { policyWindow, type PolicyWindow } from './policy-window-helper';

export interface DisclosureValues extends PolicyWindow {
  minCohort: number;
  mode: 'DENY';
}

const INT4_MAX = 2_147_483_647;

export function disclosureValues(input: DisclosureValues): DisclosureValues {
  if (
    !Number.isInteger(input.minCohort) ||
    input.minCohort < LB08_DIRECTORY_MIN_COHORT_FLOOR ||
    input.minCohort > INT4_MAX ||
    input.mode !== 'DENY'
  )
    unavailable('ALUMNI_POLICY_VALUES_INVALID');
  return {
    minCohort: input.minCohort,
    mode: input.mode,
    ...policyWindow(input.effectiveFrom, input.effectiveUntil),
  };
}

export function storedDisclosureValues(
  value: Prisma.JsonValue,
): DisclosureValues {
  if (
    !value ||
    typeof value !== 'object' ||
    Array.isArray(value) ||
    typeof value.minCohort !== 'number' ||
    value.mode !== 'DENY' ||
    typeof value.effectiveFrom !== 'string' ||
    (value.effectiveUntil !== null && typeof value.effectiveUntil !== 'string')
  )
    unavailable('ALUMNI_POLICY_VALUES_INVALID');
  return disclosureValues({
    minCohort: value.minCohort,
    mode: value.mode,
    effectiveFrom: value.effectiveFrom,
    effectiveUntil: value.effectiveUntil,
  });
}

/**
 * The table allows one open row per school, so a publication closes the window
 * of the rows earlier publications created; their values are never changed.
 * A row that would start after the new one gets an empty-as-possible window.
 * False when an open row no publication created is in the way: that row is for
 * the owner to reconcile, never rewritten here.
 */
export async function closeReplacedDisclosureRows(
  tx: Prisma.TransactionClient,
  scope: { tenant_id: string; organization_id: string },
  from: Date,
): Promise<boolean> {
  const open = await tx.alumni_directory_disclosure_policies.findMany({
    where: {
      ...scope,
      OR: [{ effective_to: null }, { effective_to: { gt: from } }],
    },
    orderBy: [{ version: 'desc' }, { effective_from: 'desc' }],
    take: 100,
  });
  const published = await tx.alumni_governed_policy_receipts.findMany({
    where: {
      ...scope,
      operation: 'DIRECTORY_PUBLISH',
      target_id: { in: open.map((row) => row.id) },
    },
    select: { target_id: true },
    take: 100,
  });
  const governed = new Set(published.map((receipt) => receipt.target_id));
  if (open.some((row) => !row.effective_to && !governed.has(row.id)))
    return false;
  for (const row of open) {
    if (!governed.has(row.id)) continue;
    const end = Math.max(from.getTime(), row.effective_from.getTime() + 1);
    await tx.alumni_directory_disclosure_policies.updateMany({
      where: { ...scope, id: row.id },
      data: { effective_to: new Date(end) },
    });
  }
  return true;
}

import { ConflictException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { FINANCE_COLLECTION_LIST_A } from '../auth/role-grants/role-grant-module-adapters';
import {
  grantSchools,
  schoolCapabilityGrants,
} from '../auth/role-grants/school-capability-grants.helper';
import { financeForbidden } from './finance-refusal';
import { loadFeeComponents, type FeeNode } from './fee-component.helper';

type Tx = Prisma.TransactionClient;

export interface Recording {
  tenantId: string;
  actorId: string | undefined;
  organizationId: string | null;
}

/** The schools of the tenant where the person may publish fees. */
async function publishingSchools(tx: Tx, who: Recording): Promise<string[]> {
  const capability = FINANCE_COLLECTION_LIST_A['finance.fee.publish'];
  if (!capability || !who.actorId) return [];
  return grantSchools(
    await schoolCapabilityGrants(tx, {
      tenantId: who.tenantId,
      principalId: who.actorId,
      capabilities: [capability],
    }),
  );
}

/**
 * features/feature-19 FR-019.g: recording a fee whose component is published
 * changes what those versions bill, so it needs the publishing permission. A
 * tenant-wide fee needs it at every school that published a member, and no
 * school's permission covers a version published for the whole organisation.
 */
async function assertMayChangePublished(
  tx: Tx,
  who: Recording,
  members: Members[],
): Promise<void> {
  const versions = await tx.fee_policy_versions.findMany({
    where: {
      tenant_id: who.tenantId,
      status: { not: 'draft' },
      OR: members.flatMap((side) => holding(side).OR),
    },
    select: { organization_id: true },
    distinct: ['organization_id'],
    take: 1_000,
  });
  if (versions.length === 0) return;
  if (versions.some((version) => !version.organization_id)) {
    throw financeForbidden(
      'A fee version published for the whole organisation holds one of these fees, and a school permission does not cover it',
    );
  }
  const granted = await publishingSchools(tx, who);
  const needed = who.organizationId
    ? [who.organizationId]
    : versions.map((version) => version.organization_id as string);
  if (!needed.every((school) => granted.includes(school))) {
    throw financeForbidden(
      'A published fee version holds this fee or one that counts as the same, so recording what it replaces also needs the permission to publish fees at every school that published it',
    );
  }
}

interface Members {
  structureIds: string[];
  itemIds: string[];
  names: Map<string, string>;
}

function membersOf(
  refs: Map<string, FeeNode>,
  find: (key: string) => string,
  key: string,
): Members {
  const members: Members = { structureIds: [], itemIds: [], names: new Map() };
  for (const [id, fee] of refs) {
    if (find(fee.key) !== find(key)) continue;
    (fee.kind === 'item' ? members.itemIds : members.structureIds).push(id);
    members.names.set(id, fee.name);
  }
  return members;
}

const holding = ({ structureIds, itemIds }: Members) => ({
  OR: [
    { fee_structure_ids: { hasSome: structureIds } },
    { fee_item_ids: { hasSome: itemIds } },
  ],
});

/**
 * features/feature-19 FR-019.e: refuses the recording of `current` replaces
 * `replaced` when it would go in a circle, when `current` is already in a
 * published version and the person may not publish, or when any published
 * version holds a fee of both components. Call it in the transaction that
 * writes the record.
 */
export async function assertRecordable(
  tx: Tx,
  who: Recording,
  current: { key: string },
  replaced: string,
): Promise<void> {
  const school = {
    tenantId: who.tenantId,
    organizationId: who.organizationId,
  };
  const { refs, find } = await loadFeeComponents(tx, school, {
    keys: [current.key, replaced],
  });
  if (find(current.key) === find(replaced)) {
    throw new ConflictException(
      'What this fee replaces is recorded once and cannot go in a circle',
    );
  }
  const [mine, theirs] = [current.key, replaced].map((key) =>
    membersOf(refs, find, key),
  );
  // A school fee: the fees that already count as it. A tenant-wide fee also
  // reaches the schools that published what it replaces.
  await assertMayChangePublished(
    tx,
    who,
    who.organizationId ? [mine] : [mine, theirs],
  );
  const published = { tenant_id: who.tenantId, status: { not: 'draft' } };
  const together = await tx.fee_policy_versions.findFirst({
    where: { ...published, AND: [holding(mine), holding(theirs)] },
    select: { fee_structure_ids: true, fee_item_ids: true },
  });
  if (together) {
    const ids = [...together.fee_structure_ids, ...together.fee_item_ids];
    const named = [mine, theirs]
      .map((side) => ids.find((id) => side.names.has(id)))
      .flatMap((id) =>
        id ? [mine.names.get(id) ?? theirs.names.get(id)] : [],
      );
    throw new ConflictException(
      `A published fee version holds both fees, so one cannot replace the other: '${named.join("' and '")}'`,
    );
  }
}

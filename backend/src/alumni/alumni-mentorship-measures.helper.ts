import type { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  MENTORSHIP_MEASURE_KINDS,
  measureCollectable,
  reportMeasure,
  type EventInventory,
  type MentorshipMeasureKind,
} from '../common/graph-alumni-directory-mentorship-policy-helper';
import type { AlumniDmScope } from './alumni-dm-scope.service';
import { alumniDmAudit, leafWhere } from './alumni-dm-write.helper';

/** LB-08-SUPPRESSION: staff-internal learner aggregates suppress below 5. */
const STAFF_INTERNAL_MIN_COHORT = 5;

/** One measure kind of the programme report (moved from AlumniMentorshipMeasuresService). */
export async function reportMeasureKind(
  prisma: PrismaService,
  scope: AlumniDmScope,
  kind: MentorshipMeasureKind,
  current: { id: string; inventory: EventInventory } | null,
  excluded: string[],
  at: Date,
) {
  if (!current || !measureCollectable(current.inventory, kind, at)) {
    return reportMeasure(kind, null, 0, 0, at);
  }
  const groups = await prisma.mentorship_measures.groupBy({
    by: ['observed'],
    where: {
      ...leafWhere(scope),
      inventory_id: current.id,
      kind,
      relationship_id: { notIn: excluded },
    },
    _count: { _all: true },
  });
  const denominator = groups.reduce((n, g) => n + g._count._all, 0);
  const observed = groups.find((g) => g.observed)?._count._all ?? 0;
  if (denominator < STAFF_INTERNAL_MIN_COHORT)
    return { kind, status: 'SUPPRESSED' as const };
  return reportMeasure(kind, current.inventory, observed, denominator, at);
}

/** The current approved, unkilled inventory at `at`, or null. */
export async function currentMentorshipInventory(
  prisma: PrismaService,
  scope: AlumniDmScope,
  at: Date,
) {
  const row = await prisma.mentorship_event_inventories.findFirst({
    where: {
      ...leafWhere(scope),
      approved_at: { not: null },
      kill_switch: false,
      effective_from: { lte: at },
      OR: [{ effective_to: null }, { effective_to: { gt: at } }],
    },
    orderBy: { effective_from: 'desc' },
  });
  if (!row) return null;
  const inventory: EventInventory = {
    measureKinds: row.measure_kinds.filter((k): k is MentorshipMeasureKind =>
      (MENTORSHIP_MEASURE_KINDS as readonly string[]).includes(k),
    ),
    approvedAt: row.approved_at,
    effectiveFrom: row.effective_from,
    effectiveTo: row.effective_to,
    killSwitch: row.kill_switch,
  };
  return { id: row.id, inventory };
}
/** Kill switch: stops collection under the inventory (moved from AlumniMentorshipMeasuresService). */
export async function killMentorshipInventory(
  prisma: PrismaService,
  scope: AlumniDmScope,
  id: string,
) {
  return prisma.$transaction(async (tx) => {
    const res = await tx.mentorship_event_inventories.updateMany({
      where: { ...leafWhere(scope), id },
      data: { kill_switch: true, version: { increment: 1 } },
    });
    if (res.count !== 1) {
      throw new DomainException(
        ErrorCode.MENTORSHIP_NOT_FOUND,
        'Inventory not found.',
      );
    }
    await alumniDmAudit(
      tx,
      scope,
      'mentorship.inventory.killed',
      'mentorship_event_inventory',
      id,
    );
    return { id, kill_switch: true };
  });
}

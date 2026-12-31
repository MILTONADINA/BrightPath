import type { Prisma } from '@prisma/client';
import { assignmentConflict } from './assignment-lifecycle.helper';

interface School {
  tenant_id: string;
  organization_id: string;
}

/** The ending each cancelled replacement gets: the revocation's own facts. */
export interface CancellingEnding {
  effective_at: Date;
  actor_id: string;
  intent_id: string;
  decision_reason: string;
  evidence_ref: string;
  evidence_provenance: string;
  decision_action: string;
}

/** Replacements one revocation may reach; past it the decision is refused. */
export const REPLACEMENT_CHAIN_MAX = 200;

interface ChainReads {
  /** Rows whose prior_id is one of these, this tenant and school only. */
  replacementsOf: (priorIds: string[]) => Promise<{ id: string }[]>;
  /** Which of these rows already end at or before the revocation. */
  endedByThen: (ids: string[]) => Promise<{ assignment_id: string }[]>;
  /** Appends the cancelling row; nothing is ever updated. */
  cancel: (assignmentId: string) => Promise<void>;
}

/**
 * A revocation reaches every replacement that corrections scheduled after the
 * revoked row (feature-30 FR-022). Each gets its own ending dated at the
 * revocation, so it never starts. A chain past the ceiling refuses rather than
 * cancel part of it.
 */
export async function cancelReplacements(
  revokedId: string,
  { replacementsOf, endedByThen, cancel }: ChainReads,
): Promise<void> {
  let frontier = [revokedId];
  let reached = 0;
  while (frontier.length > 0) {
    const rows = await replacementsOf(frontier);
    reached += rows.length;
    if (reached > REPLACEMENT_CHAIN_MAX) assignmentConflict();
    frontier = rows.map((row) => row.id);
    if (frontier.length === 0) return;
    const ended = new Set(
      (await endedByThen(frontier)).map((row) => row.assignment_id),
    );
    for (const id of frontier) if (!ended.has(id)) await cancel(id);
  }
}

const TAKE = REPLACEMENT_CHAIN_MAX + 1;
type Audit = (endingId: string) => Promise<unknown>;

export function cancelWelfareReplacements(
  tx: Prisma.TransactionClient,
  school: School,
  revokedId: string,
  ending: CancellingEnding,
  audit: Audit,
): Promise<void> {
  return cancelReplacements(revokedId, {
    replacementsOf: (ids) =>
      tx.boarding_welfare_assignments.findMany({
        where: { ...school, prior_id: { in: ids } },
        select: { id: true },
        take: TAKE,
      }),
    endedByThen: (ids) =>
      tx.boarding_welfare_assignment_endings.findMany({
        where: {
          ...school,
          assignment_id: { in: ids },
          effective_at: { lte: ending.effective_at },
        },
        select: { assignment_id: true },
        take: TAKE,
      }),
    cancel: async (assignment_id) => {
      const row = await tx.boarding_welfare_assignment_endings.create({
        data: {
          ...school,
          ...ending,
          assignment_id,
          decision_action: 'CANCEL',
        },
      });
      await audit(row.id);
    },
  });
}

export function cancelPlacementReplacements(
  tx: Prisma.TransactionClient,
  school: School,
  revokedId: string,
  ending: CancellingEnding,
  audit: Audit,
): Promise<void> {
  return cancelReplacements(revokedId, {
    replacementsOf: (ids) =>
      tx.boarding_placement_assignments.findMany({
        where: { ...school, prior_id: { in: ids } },
        select: { id: true },
        take: TAKE,
      }),
    endedByThen: (ids) =>
      tx.boarding_placement_assignment_endings.findMany({
        where: {
          ...school,
          assignment_id: { in: ids },
          effective_at: { lte: ending.effective_at },
        },
        select: { assignment_id: true },
        take: TAKE,
      }),
    cancel: async (assignment_id) => {
      const row = await tx.boarding_placement_assignment_endings.create({
        data: {
          ...school,
          ...ending,
          assignment_id,
          decision_action: 'CANCEL',
        },
      });
      await audit(row.id);
    },
  });
}

export function cancelStaffReplacements(
  tx: Prisma.TransactionClient,
  school: School,
  revokedId: string,
  ending: CancellingEnding,
  audit: Audit,
): Promise<void> {
  return cancelReplacements(revokedId, {
    replacementsOf: (ids) =>
      tx.hr_staff_assignments.findMany({
        where: { ...school, prior_id: { in: ids } },
        select: { id: true },
        take: TAKE,
      }),
    endedByThen: (ids) =>
      tx.hr_staff_assignment_endings.findMany({
        where: {
          ...school,
          assignment_id: { in: ids },
          effective_at: { lte: ending.effective_at },
        },
        select: { assignment_id: true },
        take: TAKE,
      }),
    cancel: async (assignment_id) => {
      const row = await tx.hr_staff_assignment_endings.create({
        data: {
          ...school,
          ...ending,
          assignment_id,
          decision_action: 'CANCEL',
        },
      });
      await audit(row.id);
    },
  });
}

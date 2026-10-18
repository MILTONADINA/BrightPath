import { Prisma } from '@prisma/client';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import {
  type LibraryCustodyEvent,
  type LibraryCustodyState,
  type LibraryTargetKind,
} from '../common/graph-library-policy-helper';
import {
  LIBRARY_FEATURE,
  LIBRARY_MIGRATION,
  LibraryCtx,
  LibraryTx,
} from './library-core.helper';

// ---------------------------------------------------------------------------
// Custody: compare-and-set transitions that append exactly one fact.
// ---------------------------------------------------------------------------

interface TransitionFact {
  targetKind: LibraryTargetKind;
  targetId: string;
  event: LibraryCustodyEvent;
  from: string | null;
  to: string;
  expectedVersion: number | null;
  resultingVersion: number | null;
  reason?: string;
  reference?: { kind: string; id: string };
}

export function appendTransition(
  tx: LibraryTx,
  ctx: LibraryCtx,
  fact: TransitionFact,
): Promise<void> {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    await tx.library_custody_transitions.create({
      data: {
        tenant_id: ctx.actor.tenantId,
        organization_id: ctx.organizationId,
        target_kind: fact.targetKind,
        target_id: fact.targetId,
        event: fact.event,
        from_state: fact.from,
        to_state: fact.to,
        outcome: fact.resultingVersion === null ? 'CONFLICTED' : 'COMMITTED',
        reason: fact.reason ?? null,
        expected_version: fact.expectedVersion,
        resulting_version: fact.resultingVersion,
        intent_id: ctx.intentId,
        actor_id: ctx.actor.userId,
        reference_kind: fact.reference?.kind ?? null,
        reference_id: fact.reference?.id ?? null,
      },
    });
  });
}

export interface CopyRow {
  id: string;
  organization_id: string;
  title_id: string;
  custody_state: string;
  version: number;
}

/** Move a copy only if it is still in one of `from` at exactly `copy.version`. */
export function casCopyTransition(
  tx: LibraryTx,
  ctx: LibraryCtx,
  args: {
    copy: CopyRow;
    event: Exclude<LibraryCustodyEvent, 'REGISTER'>;
    from: readonly LibraryCustodyState[];
    to: LibraryCustodyState;
    reference?: { kind: string; id: string };
    data?: Prisma.library_copiesUpdateManyMutationInput;
  },
): Promise<boolean> {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    const moved = await tx.library_copies.updateMany({
      where: {
        id: args.copy.id,
        tenant_id: ctx.actor.tenantId,
        organization_id: ctx.organizationId,
        version: args.copy.version,
        custody_state: { in: [...args.from] },
      },
      data: {
        custody_state: args.to,
        version: { increment: 1 },
        updated_at: new Date(),
        ...(args.data ?? {}),
      },
    });
    if (moved.count === 0) return false;
    await appendTransition(tx, ctx, {
      targetKind: 'COPY',
      targetId: args.copy.id,
      event: args.event,
      from: args.copy.custody_state,
      to: args.to,
      expectedVersion: args.copy.version,
      resultingVersion: args.copy.version + 1,
      reference: args.reference,
    });
    return true;
  });
}

/** A licence seat is claimed or released by moving the licence version. */
export function casLicenceVersion(
  tx: LibraryTx,
  ctx: LibraryCtx,
  args: {
    licence: { id: string; version: number };
    event: 'RESERVE' | 'RELEASE';
    reference?: { kind: string; id: string };
  },
): Promise<boolean> {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    const moved = await tx.library_licences.updateMany({
      where: {
        id: args.licence.id,
        tenant_id: ctx.actor.tenantId,
        organization_id: ctx.organizationId,
        version: args.licence.version,
      },
      data: { version: { increment: 1 }, updated_at: new Date() },
    });
    if (moved.count === 0) return false;
    await appendTransition(tx, ctx, {
      targetKind: 'LICENCE',
      targetId: args.licence.id,
      event: args.event,
      from: args.event === 'RESERVE' ? 'AVAILABLE' : 'RESERVED',
      to: args.event === 'RESERVE' ? 'RESERVED' : 'AVAILABLE',
      expectedVersion: args.licence.version,
      resultingVersion: args.licence.version + 1,
      reference: args.reference,
    });
    return true;
  });
}

/** Keep a losing claim, with its reason, as a CONFLICTED transition. */
export async function recordCustodyConflict(
  tx: LibraryTx,
  ctx: LibraryCtx,
  args: {
    targetKind: LibraryTargetKind;
    targetId: string;
    event: Exclude<LibraryCustodyEvent, 'REGISTER'>;
    seenState: string;
    wantedState: string;
    expectedVersion: number | null;
    reason: string;
    reference?: { kind: string; id: string };
  },
): Promise<void> {
  await appendTransition(tx, ctx, {
    targetKind: args.targetKind,
    targetId: args.targetId,
    event: args.event,
    from: args.seenState,
    to: args.wantedState,
    expectedVersion: args.expectedVersion,
    resultingVersion: null,
    reason: args.reason,
    reference: args.reference,
  });
}

export const COPY_UNAVAILABLE_MESSAGE =
  'This copy was just taken by someone else. We kept your request so a librarian can help.';

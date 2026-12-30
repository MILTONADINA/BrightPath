import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { AuthorityGenerationService } from './authority-generation.service';
import {
  type AuthorityPrincipal,
  type AuthorityScope,
  type AuthoritySnapshot,
  countAuthorityMetric,
  decodeGenerationStamp,
  encodeGenerationStamp,
  isSnapshotCurrent,
  snapshotFromRows,
} from './authority-generation.helper';

/**
 * Feature 36 FR-003, server replay boundary (BP-BLUEPRINT-0139-R01-AC-001,
 * BP-BLUEPRINT-0155-R02-AC-001 offline replay). A queued intent carries the
 * generation stamp it was accepted under. Before it executes, the committed
 * generation and the grant are re-checked; any revocation since queueing
 * denies it before effect. An intent whose effect already started is never
 * re-executed: it only goes to reconciliation (FR-004).
 */

export type QueuedIntentState =
  'queued' | 'initiated' | 'indeterminate' | 'settled';

export interface QueuedIntentAuthority {
  principalId: string;
  scope: AuthorityScope;
  /** Stamp from encodeGenerationStamp at queue time; absent means deny. */
  generationStamp: string | null;
  state: QueuedIntentState;
}

export type ReplayDecision =
  | { kind: 'execute'; snapshot: AuthoritySnapshot }
  | { kind: 'reconcile_only' }
  | { kind: 'already_settled' };

/** Re-check of the actual grant (role, assignment, relationship ...) at replay time. */
export type GrantRecheck = (snapshot: AuthoritySnapshot) => Promise<boolean>;

/** Stamp an intent as it is accepted into a queue (authority must be current now). */
export async function stampQueuedIntent(
  generations: Pick<AuthorityGenerationService, 'assertCurrentAuthority'>,
  principal: AuthorityPrincipal,
  scope: AuthorityScope,
): Promise<string> {
  const snapshot = await generations.assertCurrentAuthority(principal, scope);
  return encodeGenerationStamp(snapshot);
}

function revoked(reasonClass: string): DomainException {
  countAuthorityMetric('revocation_denied_total', reasonClass);
  return new DomainException(
    ErrorCode.AUTHORITY_INTENT_REVOKED,
    'Authority for this queued action was withdrawn; nothing was done',
  );
}

export async function assertQueuedIntentAuthority(
  generations: Pick<AuthorityGenerationService, 'assertCurrentAuthority'>,
  intent: QueuedIntentAuthority,
  recheckGrant: GrantRecheck,
): Promise<ReplayDecision> {
  if (intent.state === 'settled') return { kind: 'already_settled' };
  if (intent.state === 'initiated' || intent.state === 'indeterminate') {
    // The external effect may have happened: never repeat or cancel it here.
    return { kind: 'reconcile_only' };
  }
  const tenantId = intent.scope.tenantId;
  const observed = decodeGenerationStamp(
    intent.generationStamp,
    tenantId,
    intent.principalId,
  );
  if (!observed) throw revoked('missing_stamp');

  let snapshot: AuthoritySnapshot;
  try {
    snapshot = await generations.assertCurrentAuthority(
      { userId: intent.principalId, tenantId },
      intent.scope,
      observed,
    );
  } catch (error) {
    if (
      error instanceof DomainException &&
      error.code === ErrorCode.AUTHORITY_GENERATION_STALE
    ) {
      throw revoked('stale_generation');
    }
    throw error;
  }
  // Generation equality only says "nothing was revoked since"; the grant
  // itself must still answer yes. A cache can never stand in for this.
  if (!(await recheckGrant(snapshot))) throw revoked('grant_withdrawn');
  return { kind: 'execute', snapshot };
}

/**
 * Effect-time fence inside the effect's own transaction: lock the committed
 * generation rows FOR SHARE and require the snapshot the decision was made on.
 * A concurrent bump (an UPDATE of the same row) waits for this transaction, so
 * either the effect commits first under the old authority or the revocation
 * commits first and the effect is refused. A principal whose rows were never
 * created (generation 0) has nothing to lock; the first bump inserts the row,
 * so the integrator seeds rows at principal creation (wiring.md).
 */
export async function fenceGenerationInTransaction(
  tx: Prisma.TransactionClient,
  expected: AuthoritySnapshot,
): Promise<void> {
  const rows = await tx.$queryRaw<
    Array<{ subject_kind: string; subject_id: string; generation: bigint }>
  >(Prisma.sql`
    SELECT subject_kind, subject_id::text AS subject_id, generation
    FROM public.authority_generations
    WHERE tenant_id = ${expected.tenantId}::uuid
      AND ((subject_kind = 'tenant' AND subject_id = ${expected.tenantId}::uuid)
        OR (subject_kind = 'principal' AND subject_id = ${expected.principalId}::uuid))
    FOR SHARE
  `);
  const committed = snapshotFromRows(
    expected.tenantId,
    expected.principalId,
    rows,
  );
  if (!isSnapshotCurrent(expected, committed)) throw revoked('stale_at_effect');
}

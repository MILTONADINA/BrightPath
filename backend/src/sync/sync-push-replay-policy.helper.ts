/**
 * BPB-API-REPLAY FR-001 / FR-009 / FR-010 / US-56.4 / US-56.5 (feature 56) —
 * the replay contract of the legacy sync push route, POST /sync/:table.
 *
 * One transport route carries several catalogue operations, one per table, so
 * the declaration is keyed by the `table` path parameter
 * (@ApiReplayPolicyByParam): the table selects the operation, its typed replay
 * semantic and its client replay policy; the HTTP method never does. A table
 * without a declaration is refused by the dispatch before any write.
 *
 * What is declared, and why (never guessed):
 *  - clinic_visits: CREATE. The spec's Test Coverage Map names this journey the
 *    "CREATE-class replay journey" (sync-clinic-replay.spec.ts): a create keyed
 *    by the client UUID whose response-lost replay is a strict no-op.
 *  - security_rounds: CREATE, as its runner shows (sync-security-round.runner.ts:
 *    a create-shaped payload whose client UUID already exists is an idempotent
 *    replay that never re-applies stale create fields). Neither the spec nor
 *    BLUEPRINT.md names its class: OPEN QUESTION, recorded in notes.
 *  - client policy: neither source states a client policy for either table, so
 *    both publish the fail-closed RECONCILE_BEFORE_RETRY (query the original
 *    intent; never resend blindly). OPEN QUESTION.
 *  - school scope: neither table carries organization_id (schema.prisma); the
 *    runners predicate tenant_id only, so the declaration is tenant-scoped.
 *    ADR-006 leaf-school scoping of these tables is an OPEN QUESTION.
 *
 * NOT declared (deny by default, refused before any write):
 *  - attendance_records and grades: the spec and BLUEPRINT.md name no replay
 *    class, and both runners need a SERIALIZABLE transaction of their own
 *    (sync-upsert.runners.ts) that cannot be honoured inside the intent
 *    transaction, which must hold the reservation, the effect and the completion
 *    record together (FR-004). OPEN QUESTION.
 *  - students and classes: read-only for sync push (no write DTO).
 *
 * The catalogue_operation_id values are typed PLACEHOLDERS until the operation
 * catalogue (LB-09 / ADR-007) assigns them; the route also stays refused with
 * IDEMPOTENCY.WINDOW.NOT_CONFIGURED until the retention is admitted (O-56-1).
 */
import { applyDecorators } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  ApiReplayPolicyByParam,
  type ApiReplayPolicyInput,
} from '../common/api-replay/api-replay-policy.decorator';
import type { ApiReplayTx } from '../common/api-replay/api-replay-intent-transaction.helper';
import type { PrismaService } from '../prisma/prisma.service';
import type { SyncableTable } from './sync-helper.service';

/** The path parameter that selects the sync push operation. */
export const SYNC_PUSH_REPLAY_PARAM = 'table';

/** Typed placeholders until the operation catalogue assigns the ids. */
export const SYNC_PUSH_CATALOGUE_PLACEHOLDERS = {
  clinic_visits: 'SYNC.CLINIC_VISITS.PUSH',
  security_rounds: 'SYNC.SECURITY_ROUNDS.PUSH',
} as const;

export type SyncPushDeclaredTable =
  keyof typeof SYNC_PUSH_CATALOGUE_PLACEHOLDERS;

export const SYNC_PUSH_REPLAY_OPERATIONS: Readonly<
  Record<SyncPushDeclaredTable, ApiReplayPolicyInput>
> = {
  clinic_visits: {
    catalogueOperationId: SYNC_PUSH_CATALOGUE_PLACEHOLDERS.clinic_visits,
    semantic: 'CREATE',
    clientPolicy: 'RECONCILE_BEFORE_RETRY',
    schoolScoped: false,
    digestVersion: 1,
  },
  security_rounds: {
    catalogueOperationId: SYNC_PUSH_CATALOGUE_PLACEHOLDERS.security_rounds,
    semantic: 'CREATE',
    clientPolicy: 'RECONCILE_BEFORE_RETRY',
    schoolScoped: false,
    digestVersion: 1,
  },
};

/** Tables the sync push route refuses, with the recorded reason. */
export const SYNC_PUSH_REPLAY_DISABLED: Readonly<
  Record<Exclude<SyncableTable, SyncPushDeclaredTable>, string>
> = {
  attendance_records:
    'No replay class is stated; its runner needs its own SERIALIZABLE transaction',
  grades:
    'No replay class is stated; its runner needs its own SERIALIZABLE transaction',
  students: 'Read-only for sync push',
  classes: 'Read-only for sync push',
};

export function isSyncPushReplayDeclared(
  table: string,
): table is SyncPushDeclaredTable {
  return Object.prototype.hasOwnProperty.call(
    SYNC_PUSH_REPLAY_OPERATIONS,
    table,
  );
}

/** Declares the per-table replay contract of POST /sync/:table. */
export function ApiSyncPushReplay() {
  return applyDecorators(
    ApiReplayPolicyByParam({
      param: SYNC_PUSH_REPLAY_PARAM,
      operations: SYNC_PUSH_REPLAY_OPERATIONS,
    }),
  );
}

function notAdmittedInIntent(): never {
  throw new DomainException(
    ErrorCode.IDEMPOTENCY_KEY_UNSUPPORTED,
    'This operation cannot run inside its replay intent transaction',
  );
}

/**
 * A PrismaService-shaped view of the intent transaction, so the existing
 * runners write their effect inside the transaction that also holds the
 * reservation and the completion record (FR-004). A nested interactive
 * `$transaction(fn)` joins the intent transaction; a nested call that asks for
 * its own isolation level, or the batch (array) form, is refused because the
 * intent transaction cannot honour it.
 */
export function syncReplayTxClient(tx: ApiReplayTx): PrismaService {
  const join = (arg: unknown, options?: { isolationLevel?: unknown }) => {
    if (typeof arg !== 'function' || options?.isolationLevel !== undefined) {
      notAdmittedInIntent();
    }
    return (arg as (client: ApiReplayTx) => Promise<unknown>)(tx);
  };
  return new Proxy(tx as object, {
    get(target, prop) {
      if (prop === '$transaction') return join;
      return Reflect.get(target, prop) as unknown;
    },
  }) as unknown as PrismaService;
}

/**
 * The client a declared sync push writes through. Outside the dispatch (no
 * intent transaction on the request) the declared operation is refused: it
 * never runs without its replay protection (fail closed).
 */
export function syncReplayEffectClient(req: {
  apiReplayTx?: ApiReplayTx;
}): PrismaService {
  if (!req.apiReplayTx) {
    throw new DomainException(
      ErrorCode.IDEMPOTENCY_STORAGE_UNAVAILABLE,
      'This operation runs only inside its declared replay transaction',
    );
  }
  return syncReplayTxClient(req.apiReplayTx);
}

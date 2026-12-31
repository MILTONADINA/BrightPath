/**
 * BPB-API-REPLAY (feature 56) attached to the feature 57 intent routes,
 * POST /sync/intents and POST /sync/intents/batch.
 *
 * Feature 57 owns the routes and the offline envelope; feature 56 owns the
 * durable idempotency and replay. Every intent goes through the replay
 * dispatch (INV-AUTHZ-597, b1231 default 14): one transport route carries
 * several catalogue operations, selected by the generated record's
 * `operation_id` (never by the HTTP method), and each batch item is its own
 * intent. A value without a declaration is refused before any write.
 *
 * PROVISIONAL (b1231 default 14; neither feature 56 nor 57 names them):
 *  - an upsert replaces the whole record under its `base_version`
 *    (AGGREGATE_REPLACE); a delete is a STATE_TRANSITION under it;
 *  - `catalogueOperationId` is a placeholder until ADR-007 assigns ids;
 *  - the reservation names no school: the operation service derives it from
 *    the record and checks it on every send.
 * The replay window and retention stay named configuration (O-56-1): without
 * them every send answers IDEMPOTENCY.WINDOW.NOT_CONFIGURED.
 */
import { applyDecorators } from '@nestjs/common';
import {
  ApiReplayPolicyByBody,
  type ApiReplayPolicyInput,
} from '../common/api-replay/api-replay-policy.decorator';
import type { ApiReplayPerIntentRequest } from '../common/api-replay/api-replay-per-intent.helper';
import {
  SYNC_OPERATION_CATALOGUE,
  SYNC_OPERATION_IDS,
  type SyncOperationId,
} from './sync-operation-catalogue';
import type { IntentDispatch } from './sync-operation-commit.helper';

/** The generated record's field that selects the catalogue operation. */
export const SYNC_INTENT_REPLAY_FIELD = 'operation_id';

const contract = (id: SyncOperationId): ApiReplayPolicyInput => ({
  catalogueOperationId: `SYNC.${id.toUpperCase()}`,
  semantic:
    SYNC_OPERATION_CATALOGUE[id].action === 'delete'
      ? 'STATE_TRANSITION'
      : 'AGGREGATE_REPLACE',
  schoolScoped: false,
  digestVersion: 1,
  baseVersionFields: ['base_version'],
});

/** One replay contract per operation of the closed sync catalogue. */
export const SYNC_INTENT_REPLAY_OPERATIONS: Readonly<
  Partial<Record<SyncOperationId, ApiReplayPolicyInput>>
> = Object.freeze(
  Object.fromEntries(SYNC_OPERATION_IDS.map((id) => [id, contract(id)])),
);

/** Declares the per-operation replay contract of the sync intent routes. */
export function ApiSyncIntentReplay() {
  return applyDecorators(
    ApiReplayPolicyByBody({
      field: SYNC_INTENT_REPLAY_FIELD,
      operations: SYNC_INTENT_REPLAY_OPERATIONS,
      perIntent: { batchField: 'items' },
    }),
  );
}

/**
 * The request's replay dispatch for one intent (`item`: its batch position).
 * The product mounts the dispatcher globally (ApiReplayModule), so every
 * request to these routes has one. Undefined only in a harness that mounts the
 * controller without it, as for every declared replay route.
 */
export function syncIntentDispatch(
  req: ApiReplayPerIntentRequest,
  item?: number,
): IntentDispatch | undefined {
  const run = req.apiReplayRun;
  return run && ((effect) => run(effect, item));
}

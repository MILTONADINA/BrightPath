/**
 * BPB-API-REPLAY (feature 56) attached to the feature 57 intent routes,
 * POST /sync/intents and POST /sync/intents/batch.
 *
 * Feature 57 owns the routes and the offline envelope; feature 56 owns the
 * durable idempotency, INDETERMINATE semantics and operation-specific replay
 * (feature-57 Assumptions). One transport route carries several catalogue
 * operations, selected by the generated record's `operation_id` body field
 * (@ApiReplayPolicyByBody), never by the HTTP method. A value without a
 * declaration is refused by the replay dispatch before any write.
 *
 * NOTHING is declared yet (deny by default, never guessed):
 *  - neither feature 56, feature 57 nor BLUEPRINT.md names the typed replay
 *    semantic (CREATE / AGGREGATE_REPLACE / ...) or the client replay policy of
 *    any sync operation, and the binding of the feature 56 sync anchor to a
 *    route is an open owner question;
 *  - the operation runners need a SERIALIZABLE transaction of their own
 *    (SyncOperationService), which the intent transaction cannot honour while
 *    it holds the reservation, the effect and the completion record (FR-004);
 *  - clinic_visits is never offline-admissible (feature 07, feature 57 Data
 *    Requirements) and is absent from the catalogue.
 * A batch body carries per-item records and no top-level `operation_id`, so
 * the batch is refused by the same declaration until the per-item binding is
 * decided. The routes also stay behind the feature 28 profile gate and the
 * replay window (IDEMPOTENCY.WINDOW.NOT_CONFIGURED, O-56-1).
 */
import { applyDecorators } from '@nestjs/common';
import {
  ApiReplayPolicyByBody,
  type ApiReplayPolicyInput,
} from '../common/api-replay/api-replay-policy.decorator';
import type { SyncOperationId } from './sync-operation-catalogue';

/** The generated record's field that selects the catalogue operation. */
export const SYNC_INTENT_REPLAY_FIELD = 'operation_id';

/** Declared replay contracts per catalogue operation: none admitted yet. */
export const SYNC_INTENT_REPLAY_OPERATIONS: Readonly<
  Partial<Record<SyncOperationId, ApiReplayPolicyInput>>
> = Object.freeze({});

/** Declares the per-operation replay contract of the sync intent routes. */
export function ApiSyncIntentReplay() {
  return applyDecorators(
    ApiReplayPolicyByBody({
      field: SYNC_INTENT_REPLAY_FIELD,
      operations: SYNC_INTENT_REPLAY_OPERATIONS as Readonly<
        Record<string, ApiReplayPolicyInput>
      >,
    }),
  );
}

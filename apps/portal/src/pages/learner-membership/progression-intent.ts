/**
 * Intent identities for progression writes (FR-003, FR-006, FR-010).
 *
 * The server binds an `intent_id` to the digest of the request, so the same id may only
 * travel again with the same content. A keeper therefore reuses its id only while the
 * request is unchanged and its outcome is still unknown (lost response); an edited
 * request, an accepted request and a refused request each get a new id.
 *
 * Everything here is held in memory for the life of the screen. Nothing is written to
 * localStorage, sessionStorage, IndexedDB or a service worker, and nothing retries by
 * itself: a retry is always a person pressing the button again while online.
 */
import {
  newProgressionIntentId,
  type ProgressionBatchItemBody,
} from '@/lib/api/learner-membership/progression';

/** Key-order independent JSON, so the same content always yields the same text. */
export function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  if (typeof value === 'object' && value !== null) {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, item]) => item !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([key, item]) => `${JSON.stringify(key)}:${stableStringify(item)}`);
    return `{${entries.join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

export interface IntentKeeper {
  /** The pending id when `payload` is unchanged and unanswered; otherwise a new id. */
  intentFor(payload: unknown): string;
  /** The server answered (accepted or refused): the next request is a new intent. */
  settle(): void;
  /** True while a request was sent and no answer has been seen. */
  hasPending(): boolean;
}

export function createIntentKeeper(mint: () => string = newProgressionIntentId): IntentKeeper {
  let pending: { digest: string; intentId: string } | null = null;
  return {
    intentFor(payload) {
      const digest = stableStringify(payload);
      if (pending && pending.digest === digest) return pending.intentId;
      pending = { digest, intentId: mint() };
      return pending.intentId;
    },
    settle() {
      pending = null;
    },
    hasPending() {
      return pending !== null;
    },
  };
}

export interface BatchIntents {
  intentId: string;
  items: ProgressionBatchItemBody[];
}

export interface BatchIntentKeeper {
  /**
   * The batch intent and the per-item intents for exactly this selection. An item keeps
   * its `item_intent_id` for as long as the outcome is unknown, even when the selection
   * around it changes, so one approved decision can never be applied under two identities.
   */
  intentsFor(decisionIds: readonly string[]): BatchIntents;
  settle(): void;
  hasPending(): boolean;
}

export function createBatchIntentKeeper(mint: () => string = newProgressionIntentId): BatchIntentKeeper {
  const batch = createIntentKeeper(mint);
  const itemIntents = new Map<string, string>();
  return {
    intentsFor(decisionIds) {
      const items = decisionIds.map((decisionId) => {
        let itemIntentId = itemIntents.get(decisionId);
        if (!itemIntentId) {
          itemIntentId = mint();
          itemIntents.set(decisionId, itemIntentId);
        }
        return { decision_id: decisionId, item_intent_id: itemIntentId };
      });
      return { intentId: batch.intentFor(items), items };
    },
    settle() {
      batch.settle();
      itemIntents.clear();
    },
    hasPending() {
      return batch.hasPending();
    },
  };
}

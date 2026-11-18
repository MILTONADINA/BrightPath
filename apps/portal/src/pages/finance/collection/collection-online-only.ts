/**
 * FR-006 / FR-013 (BP-GLOBAL-AC-005): finance collection is online-only in
 * every admitted profile.
 *
 * - While offline, nothing is sent, queued, cached or kept for later: the
 *   call is refused before any request and the screen shows the offline
 *   state. Reconnecting replays nothing.
 * - A mutation whose response was lost (no response at all) is retried only
 *   while online, only a bounded number of times and only under the same
 *   `intent_id` / Idempotency-Key, so the server returns its first outcome
 *   instead of creating a second effect. If the outcome is still unknown, the
 *   last error is rethrown and is classified `indeterminate`, never success.
 * - A response the server did send (any status) is conclusive for this layer
 *   and is never retried here.
 */
import { classifyCollectionError, type CollectionFailure } from './collection-errors';

/** Path prefixes (relative to /api/v1) whose responses are never stored or queued. */
export const COLLECTION_ONLINE_ONLY_PREFIXES = ['/finance/', '/payments/'] as const;

/** Extra sends of the same intent after a lost response, while online. */
export const COLLECTION_LOST_RESPONSE_RESENDS = 2;
const RESEND_BASE_DELAY_MS = 400;

export const COLLECTION_OFFLINE_CODE = 'COLLECTION.OFFLINE';

export class CollectionOfflineError extends Error {
  readonly code = COLLECTION_OFFLINE_CODE;
  /** Nothing was sent, so nothing can have been committed. */
  readonly sent = false;

  constructor() {
    super('You are offline. Nothing was sent.');
    this.name = 'CollectionOfflineError';
  }
}

export function isCollectionOfflineError(error: unknown): error is CollectionOfflineError {
  return error instanceof CollectionOfflineError;
}

export function isCollectionPath(path: string): boolean {
  return COLLECTION_ONLINE_ONLY_PREFIXES.some(
    (prefix) => path.startsWith(prefix) || path === prefix.slice(0, -1),
  );
}

export function collectionIsOnline(): boolean {
  return typeof navigator === 'undefined' ? true : navigator.onLine !== false;
}

/** Refuses before any request while offline. */
export function assertCollectionOnline(isOnline: () => boolean = collectionIsOnline): void {
  if (!isOnline()) throw new CollectionOfflineError();
}

/** The offline screen state (FR-007 vocabulary). */
export function collectionOfflineFailure(): CollectionFailure {
  return classifyCollectionError(undefined, { mutation: false, online: false });
}

/**
 * Screen classification that keeps "refused offline, nothing sent" apart from
 * "sent, outcome unknown" (the shared classifier would call both
 * indeterminate for a mutation).
 */
export function classifyCollectionFailure(
  error: unknown,
  options: { mutation: boolean; online?: boolean },
): CollectionFailure {
  if (isCollectionOfflineError(error)) return collectionOfflineFailure();
  return classifyCollectionError(error, options);
}

/** True only when no response arrived at all: the outcome is unknown. */
export function isLostResponse(error: unknown): boolean {
  if (isCollectionOfflineError(error)) return false;
  if (typeof error !== 'object' || error === null) return false;
  return !('response' in error) || (error as { response?: unknown }).response == null;
}

export interface OnlineOnlyOptions {
  isOnline?: () => boolean;
  wait?: (ms: number) => Promise<void>;
  resends?: number;
}

const defaultWait = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

/** One read: refused while offline, never cached, never retried here. */
export async function collectionRead<T>(
  send: () => Promise<T>,
  options: Pick<OnlineOnlyOptions, 'isOnline'> = {},
): Promise<T> {
  assertCollectionOnline(options.isOnline);
  return send();
}

/**
 * One mutation under one intent. `send` must put `intentId` in the body and
 * the Idempotency-Key header every time it is called.
 */
export async function collectionMutation<T>(
  intentId: string,
  send: (intentId: string) => Promise<T>,
  options: OnlineOnlyOptions = {},
): Promise<T> {
  if (typeof intentId !== 'string' || intentId.length === 0) {
    throw new Error('A collection mutation needs an intent id.');
  }
  const isOnline = options.isOnline ?? collectionIsOnline;
  const wait = options.wait ?? defaultWait;
  const resends = Math.max(0, Math.min(options.resends ?? COLLECTION_LOST_RESPONSE_RESENDS, 5));
  assertCollectionOnline(isOnline);
  let attempt = 0;
  for (;;) {
    try {
      return await send(intentId);
    } catch (error) {
      // Offline now: stop. The outcome stays unknown; nothing is kept for later.
      if (!isLostResponse(error) || attempt >= resends || !isOnline()) throw error;
      attempt += 1;
      await wait(RESEND_BASE_DELAY_MS * 2 ** (attempt - 1));
      if (!isOnline()) throw error;
    }
  }
}

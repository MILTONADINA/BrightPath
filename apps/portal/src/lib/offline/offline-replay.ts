// DIRECT FETCH: this module replays queued mutations via native fetch() — see docs/TECH_DEBT.md ARCH-1
import { prodConsole } from "@/lib/production-logger";
import { supabase } from "@/lib/auth/supabase-client";

export type QueuedRequest = {
  id: string;
  url: string;
  method: string;
  headers: Record<string, string>;
  body: string | null;
  timestamp: number;
  retryCount: number;
  failedAt?: number;
  lastError?: string;
};

/** Event dispatched on window when ops are dead-lettered (UI can toast). */
export const OFFLINE_SYNC_FAILED_EVENT = 'offline-sync-failed';

export type ReplayOutcome =
  | { kind: 'success' }
  | { kind: 'unauthorized' } // keep pending, do not burn a retry
  | { kind: 'retry' } // server/transient error, increment retry
  | { kind: 'error' }; // exception (connectivity) — keep pending, no retry

/**
 * Resolve the Authorization header from the CURRENT Supabase session rather
 * than the (possibly expired) token captured at enqueue time (audit F-037).
 */
async function freshAuthHeaders(
  stored: Record<string, string>
): Promise<Record<string, string>> {
  const headers = { ...stored };
  try {
    const {
      data: initialSessionData,
      error: sessionError,
    } = await supabase.auth.getSession();
    if (sessionError) throw sessionError;
    let session = initialSessionData.session;
    if (!session) {
      const refreshed = await supabase.auth.refreshSession();
      if (refreshed.error) throw refreshed.error;
      session = refreshed.data.session;
    }
    if (session?.access_token) {
      headers.Authorization = `Bearer ${session.access_token}`;
    } else {
      // No live session — drop the stale token so we don't replay it.
      delete headers.Authorization;
    }
  } catch (error) {
    delete headers.Authorization;
    prodConsole.warn('[Offline Queue] Could not refresh auth for replay:', error);
  }
  return headers;
}

/**
 * Send one queued request with a freshly-resolved token. An auth failure
 * (401/403) triggers ONE token-refresh-and-retry that does NOT consume the
 * retry budget — a stale enqueue-time JWT is not an operation failure.
 */
export async function replayRequest(request: QueuedRequest): Promise<ReplayOutcome> {
  const send = (headers: Record<string, string>) =>
    fetch(request.url, { method: request.method, headers, body: request.body });

  try {
    let response = await send(await freshAuthHeaders(request.headers));

    if (response.status === 401 || response.status === 403) {
      const refreshed = await supabase.auth.refreshSession();
      if (refreshed.error) {
        prodConsole.warn('[Offline Queue] Session refresh failed; keeping request pending.', refreshed.error);
        return { kind: 'unauthorized' };
      }
      if (refreshed.data.session?.access_token) {
        response = await send({
          ...request.headers,
          Authorization: `Bearer ${refreshed.data.session.access_token}`,
        });
      }
    }

    if (response.ok) return { kind: 'success' };
    if (response.status === 401 || response.status === 403) {
      prodConsole.warn(
        `[Offline Queue] Request ${request.id} still unauthorized after refresh; keeping pending.`
      );
      return { kind: 'unauthorized' };
    }
    request.lastError = `HTTP ${response.status}`;
    return { kind: 'retry' };
  } catch (error) {
    // Connectivity/transient error — keep in queue, do not burn a retry.
    prodConsole.error(`[Offline Queue] Error processing request ${request.id}:`, error);
    return { kind: 'error' };
  }
}

/** Surface a 'failed to sync N items' signal to the UI (toast/banner). */
export function notifyFailed(count: number): void {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(
      new CustomEvent(OFFLINE_SYNC_FAILED_EVENT, { detail: { count } })
    );
  }
}

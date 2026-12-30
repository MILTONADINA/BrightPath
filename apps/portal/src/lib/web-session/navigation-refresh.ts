import { browserStore } from '@/lib/auth/durable-auth-storage';
import { getConfig } from '@/lib/config';

/** INV-SEC-250: a scheduling hint only. No handle, identity, proof or refresh retry. */
const MAX_WAIT_MS = 30000;
const POLL_MS = 100;

function pending(): string | null {
  try { return browserStore.getItem('pendingRefresh'); } catch { return null; }
}
function clear(expected: string | null): void {
  try {
    if (pending() === expected) browserStore.removeItem('pendingRefresh');
  } catch { /* Storage may be unavailable; the deadline still bounds recovery. */ }
}

/** Keepalive lets the browser accept Set-Cookie even when the initiating document goes away. */
export async function navigationSafeRefresh(send: () => Promise<Response>): Promise<Response> {
  const deadline = String(Date.now() + Math.min(getConfig().api.timeout, MAX_WAIT_MS));
  try { browserStore.setItem('pendingRefresh', deadline); } catch { /* Fail closed on the next load. */ }
  try { return await send(); } finally { clear(deadline); }
}

/**
 * A replacement document can arrive before the keepalive response's cookie.
 * Retry ONLY status 401s, only within the original deadline. A 200 must still
 * pass the ordinary principal/contract validation; a hint never authenticates.
 * No hint, expired/corrupt hint, denied refresh or lost response stays fail-closed.
 */
export async function readStatusAfterNavigation(read: () => Promise<Response>): Promise<Response> {
  const hint = pending();
  const now = Date.now();
  const until = Number(hint);
  const deadline = hint !== null && Number.isSafeInteger(until) && until > now && until <= now + MAX_WAIT_MS
    ? until : now;
  try {
    let response = await read();
    while (response.status === 401 && Date.now() < deadline) {
      await new Promise<void>((done) => setTimeout(done, Math.min(POLL_MS, deadline - Date.now())));
      response = await read();
    }
    return response;
  } finally { clear(hint); }
}

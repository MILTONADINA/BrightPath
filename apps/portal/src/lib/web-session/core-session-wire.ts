/** Core ceremonies reuse the existing ADR-005 client and contract. */
import { createBffWebSessionClient } from '@/lib/bff/web-session/client';
import { BffWebSessionError } from '@/lib/bff/web-session/contract';
import { getCsrfProof } from './csrf-proof';
import type { BffHttpResult, FetchLike } from './bff-session-http';

export function createCoreSessionWire(fetcher: FetchLike) {
  const client = createBffWebSessionClient(fetcher, getCsrfProof);
  return async (action: 'status' | 'login' | 'refresh', email = '', password = ''): Promise<BffHttpResult> => {
    try {
      const body = action === 'login' ? await client.login(email, password) : await client[action]();
      return { status: 200, body };
    } catch (error) {
      if (!(error instanceof BffWebSessionError)) return { status: 0, body: null };
      // A malformed success must fence, never become an authenticated state.
      return { status: error.status ?? 0, body: null, releaseRefused: error.releaseRefused };
    }
  };
}

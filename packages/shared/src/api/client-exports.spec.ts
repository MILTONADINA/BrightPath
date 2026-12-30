/**
 * AGENTS.md (portal/shared source cap 300 lines): client.ts was split along its seams (types, support, replay).
 * Every export it had stays reachable from the package entry `@brightpath/shared/api` (src/api/index.ts).
 */
import { describe, expect, it } from 'vitest';
import * as api from './index';
import type {
  AuthenticatedApiClientBearerTransport,
  AuthenticatedApiClientCookieTransport,
  AuthenticatedApiClientError,
  AuthenticatedApiClientEvents,
  AuthenticatedApiClientOptions,
} from './index';

describe('client.ts split keeps the public exports of api/index.ts', () => {
  it('re-exports the runtime values of the former client.ts', () => {
    expect(api.BFF_CSRF_HEADER).toBe('x-bp-csrf');
    expect(typeof api.createAuthenticatedApiClient).toBe('function');
  });

  it('re-exports the former client.ts types (checked by the package typecheck)', () => {
    const options: AuthenticatedApiClientOptions | null = null;
    const parts: Array<
      | AuthenticatedApiClientBearerTransport
      | AuthenticatedApiClientCookieTransport
      | AuthenticatedApiClientError
      | AuthenticatedApiClientEvents
      | null
    > = [options];
    expect(parts).toHaveLength(1);
  });
});

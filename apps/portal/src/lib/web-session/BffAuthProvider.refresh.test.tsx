/**
 * Auth.tsx releases the post-challenge redirect hold only when
 * refreshUserData() resolves. In BFF mode the reload swallowed a failed read
 * (429, outage, denial): profile/roles were set empty and the promise still
 * resolved, so the redirect decided on empty data. A reload that does not
 * return live profile and roles must reject; a successful one resolves.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, act } from '@testing-library/react';
import { useContext } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { AuthContextType } from '@/contexts/auth-types';

const h = vi.hoisted(() => ({
  load: vi.fn(),
  fakeClient: {
    subscribe: () => () => undefined,
    getState: () => ({ kind: 'authenticated' }),
    bootstrap: vi.fn(async () => undefined),
    fenceFromDenial: vi.fn(async () => undefined),
  },
}));

vi.mock('./bff-session-client', () => ({ getBffSessionClient: () => h.fakeClient }));
vi.mock('./use-bff-session', () => ({
  useBffSessionState: () => ({
    kind: 'authenticated',
    principal: { userId: 'u1', tenantId: 't1', role: 'authenticated', mustChangePassword: false },
  }),
}));
vi.mock('./bff-principal-data', () => ({ loadPrincipalData: h.load }));
vi.mock('./mfa-requirement', () => ({ clearMfaRequired: vi.fn(), markMfaRequired: vi.fn() }));
vi.mock('./local-private-state', () => ({ purgeLegacyProviderSession: vi.fn() }));

import { BffAuthProvider } from './BffAuthProvider';
import { AuthContext } from '@/lib/auth/auth-context-object';

const OK = { kind: 'ok', profile: { id: 'u1', tenant_id: 't1' }, roles: [] };

async function mountProvider(): Promise<{ current: AuthContextType | undefined }> {
  const seen: { current: AuthContextType | undefined } = { current: undefined };
  function Probe() {
    seen.current = useContext(AuthContext);
    return null;
  }
  const qc = new QueryClient();
  await act(async () => {
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <BffAuthProvider>
            <Probe />
          </BffAuthProvider>
        </MemoryRouter>
      </QueryClientProvider>,
    );
  });
  return seen;
}

describe('BffAuthProvider.refreshUserData', () => {
  beforeEach(() => {
    h.load.mockReset();
    h.load.mockResolvedValue(OK); // the initial transition load
  });

  it('rejects when the reload comes back unavailable (e.g. /auth/roles 429)', async () => {
    const auth = await mountProvider();
    h.load.mockResolvedValueOnce({ kind: 'unavailable' });
    await expect(auth.current?.refreshUserData()).rejects.toThrow();
  });

  it('rejects when the reload is denied', async () => {
    const auth = await mountProvider();
    h.load.mockResolvedValueOnce({ kind: 'denied' });
    await expect(auth.current?.refreshUserData()).rejects.toThrow();
  });

  it('resolves when live profile and roles were read', async () => {
    const auth = await mountProvider();
    h.load.mockResolvedValueOnce(OK);
    await expect(auth.current?.refreshUserData()).resolves.toBeUndefined();
  });
});

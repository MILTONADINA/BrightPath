/**
 * INV-AUTHZ-034 — a discovery client chunk that fails to load must not poison
 * every later read. The admission hook loads the client on demand; a rejected
 * import is forgotten, so the query's own retry can succeed.
 */
import { renderHook, waitFor, configure } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';

// A real lazy chunk, the navigation graph and a loaded CI worker can each take
// longer than Testing Library's one-second default to settle.
configure({ asyncUtilTimeout: 5000 });

const loads = vi.hoisted(() => ({ attempts: 0 }));
const fetchReleaseDiscovery = vi.hoisted(() => vi.fn());

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'user-1' } }) }));
vi.mock('@/lib/api/release-discovery', () => {
  loads.attempts += 1;
  if (loads.attempts === 1) throw new Error('Failed to fetch dynamically imported module');
  return { fetchReleaseDiscovery };
});

import { useLiveReleaseAdmission } from '@/hooks/useReleaseAdmission';

describe('the on-demand discovery client', () => {
  it('recovers on the automatic retry after its chunk failed to load once', async () => {
    fetchReleaseDiscovery.mockResolvedValue({
      kind: 'PROFILE_SELECTED',
      operations: new Set(['http.SubjectsController.findAll']),
      manifestDigest: 'sha256:aaa',
      generation: 1,
    });
    const client = new QueryClient();
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useLiveReleaseAdmission(), { wrapper });
    await waitFor(() => expect(result.current.status).toBe('ready'), { timeout: 4000 });
    expect(loads.attempts).toBe(2);
    expect(result.current.admits('/admin/subjects')).toBe(true);
  });
});

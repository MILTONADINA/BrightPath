import { render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { authState, realtime } = vi.hoisted(() => ({
  authState: { user: null as { id: string } | null },
  realtime: vi.fn(),
}));

vi.mock('@/contexts/AuthContext', () => ({
  // ADR-005: no provider session exists in the browser; the user is the principal.
  useAuth: () => ({ session: null, user: authState.user }),
}));
vi.mock('@/hooks/useRealtimeEvents', () => ({
  useRealtimeEvents: (options: unknown) => realtime(options),
}));

import { RealtimeToast } from '@/components/common/RealtimeToast';

describe('RealtimeToast under the BFF (finding 4)', () => {
  beforeEach(() => {
    realtime.mockClear();
  });

  it('connects for an authenticated principal even though no provider access token exists', () => {
    authState.user = { id: 'user-1' };
    render(<RealtimeToast />);
    expect(realtime).toHaveBeenLastCalledWith(expect.objectContaining({ enabled: true }));
  });

  it('stays disconnected when no user is authenticated', () => {
    authState.user = null;
    render(<RealtimeToast />);
    expect(realtime).toHaveBeenLastCalledWith(expect.objectContaining({ enabled: false }));
  });
});

import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// Render the REAL SessionManagement page with mocked data hooks so the test
// actually exercises the session-row markup. This guards the R57 regression
// where the row read the removed `last_activity_at` field -> new Date(undefined)
// -> formatDistanceToNow RangeError (Invalid time value).
const session = {
  id: 's1',
  user_id: 'u1',
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
  last_active_at: new Date(Date.now() - 60_000).toISOString(),
  ip_address: '127.0.0.1',
  device_type: 'desktop' as const,
  browser: 'Chrome',
  os: 'macOS',
  is_current: true,
};

vi.mock('@/hooks/useSessionManagement', () => ({
  useActiveSessions: () => ({ data: [session], isLoading: false }),
  useSessionSettings: () => ({ data: undefined }),
  useUpdateSessionSettings: () => ({ mutate: vi.fn(), isPending: false }),
  useRevokeSession: () => ({ mutate: vi.fn(), isPending: false }),
  useLogoutAllDevices: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock('./SecuritySettingsTab', () => ({
  SecuritySettingsTab: () => <div data-testid="security-settings-tab" />,
}));

vi.mock('@/pages/settings/SecuritySettingsTab', () => ({
  SecuritySettingsTab: () => <div data-testid="security-settings-tab" />,
}));

import SessionManagementPage from '@/pages/settings/SessionManagement';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('SessionManagement (settings page)', () => {
  it('renders the page heading', () => {
    const { container } = wrap(<SessionManagementPage />);
    expect(container.textContent).toContain('Session Management');
  });

  it('renders active sessions tab', () => {
    const { container } = wrap(<SessionManagementPage />);
    expect(container.textContent).toContain('Active Sessions');
  });

  it('renders security settings tab trigger', () => {
    const { container } = wrap(<SessionManagementPage />);
    expect(container.textContent).toContain('Security Settings');
  });

  it('renders a session row using last_active_at without throwing Invalid time value', () => {
    const { container } = wrap(<SessionManagementPage />);
    // device + last-active text must render (would throw a RangeError if the
    // component read the undefined `last_activity_at`)
    expect(container.textContent).toContain('Chrome on macOS');
    expect(container.textContent).toContain('Last active');
    expect(container.textContent).toMatch(/ago/);
  });
});

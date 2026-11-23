import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { mockBffSessions } from '../../helpers/bff-sessions';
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

vi.mock('@/lib/api/sessions', () => ({
  fetchTenantSessionSettings: vi.fn().mockResolvedValue({ idle_timeout_minutes: 30 }),
  fetchSecuritySettings: vi.fn().mockResolvedValue({ enforcement: { session_policy: true } }),
}));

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
  beforeEach(() => { mockBffSessions(); });
  afterEach(() => { vi.restoreAllMocks(); });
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

  it('renders privacy-safe device and coarse activity instead of raw browser metadata', async () => {
    const { container } = wrap(<SessionManagementPage />);
    expect(await screen.findByText('Computer')).toBeInTheDocument();
    expect(container.textContent).not.toContain('Chrome on macOS');
    expect(container.textContent).toContain('Last active');
    expect(container.textContent).toMatch(/Last active around \d{2}:00, \d{1,2} \w{3} \d{4}/);
    expect(container.textContent).not.toContain('127.0.0.1');
  });
});

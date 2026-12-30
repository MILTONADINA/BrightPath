import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

type SessionRow = { id: string; user_agent: string | null; ip_address: string | null; last_active_at: string };

const st = vi.hoisted(() => ({
  sessions: undefined as SessionRow[] | undefined,
  isLoading: false,
  error: null as Error | null,
  revokeSession: vi.fn<(id: string) => void>(),
  revokeAllSessions: vi.fn<() => void>(),
}));

vi.mock('@/hooks/useUserSessions', () => ({
  useUserSessions: () => ({
    sessions: st.sessions,
    isLoading: st.isLoading,
    error: st.error,
    revokeSession: st.revokeSession,
    revokeAllSessions: st.revokeAllSessions,
  }),
}));

import UserSessionsPage from '@/pages/security/UserSessionsPage';

const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString();
const laptop: SessionRow = { id: 'sess-1', user_agent: 'Firefox 133 on Linux', ip_address: '197.248.1.10', last_active_at: minutesAgo(5) };
const phone: SessionRow = { id: 'sess-2', user_agent: null, ip_address: null, last_active_at: minutesAgo(5) };

const renderPage = () => render(<MemoryRouter><UserSessionsPage /></MemoryRouter>);

beforeEach(() => {
  st.sessions = [laptop, phone];
  st.isLoading = false;
  st.error = null;
  st.revokeSession.mockReset();
  st.revokeAllSessions.mockReset();
});

describe('UserSessionsPage', () => {
  it('shows only a progress indicator while sessions load', () => {
    st.isLoading = true;
    renderPage();
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Active Sessions' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Revoke All' })).toBeNull();
  });

  it('shows the load-failure state and no session controls when the read fails', () => {
    st.error = new Error('GET /security/sessions 403');
    renderPage();
    expect(screen.getByText('Failed to load')).toBeInTheDocument();
    expect(screen.getByText('Please try again or contact support.')).toBeInTheDocument();
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Revoke All' })).toBeNull();
  });

  it('lists each session with device, IP, relative activity and Active badge, with fallbacks for missing fields', () => {
    renderPage();
    expect(screen.getByRole('heading', { level: 1, name: 'Active Sessions' })).toBeInTheDocument();
    expect(screen.getByText('2 active sessions')).toBeInTheDocument();
    const rows = screen.getAllByRole('row').slice(1);
    expect(rows).toHaveLength(2);
    expect(within(rows[0]).getByText('Firefox 133 on Linux')).toBeInTheDocument();
    expect(within(rows[0]).getByText('197.248.1.10')).toBeInTheDocument();
    expect(within(rows[0]).getByText('5 minutes ago')).toBeInTheDocument();
    expect(within(rows[0]).getByText('Active')).toBeInTheDocument();
    expect(within(rows[1]).getByText('Unknown device')).toBeInTheDocument();
    expect(within(rows[1]).getByText('-')).toBeInTheDocument();
  });

  it('shows the empty state and a zero count when no session is active', () => {
    st.sessions = [];
    renderPage();
    expect(screen.getByText('No active sessions')).toBeInTheDocument();
    expect(screen.getByText('0 active sessions')).toBeInTheDocument();
    expect(screen.queryByRole('table')).toBeNull();
  });
});

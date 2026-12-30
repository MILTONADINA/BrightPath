import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { format } from 'date-fns';

type Session = {
  id: string;
  device_type?: string;
  browser?: string;
  os?: string;
  ip_address?: string;
  location?: string;
  last_active_at: string;
  is_current: boolean;
};

const sm = vi.hoisted(() => ({
  sessions: undefined as Session[] | undefined,
  isLoading: false,
  error: null as Error | null,
  revoke: vi.fn(),
  revokeAll: vi.fn(),
}));

vi.mock('@/hooks/useSessionManagement', () => ({
  useSessionManagement: () => ({
    sessions: sm.sessions,
    isLoading: sm.isLoading,
    error: sm.error,
    revokeSession: { mutate: sm.revoke },
    revokeAllOtherSessions: { mutate: sm.revokeAll },
  }),
}));

import SessionManagementPage from '@/pages/settings/SessionManagementPage';

const current: Session = { id: 's-cur', device_type: 'desktop', browser: 'Firefox', os: 'Linux', ip_address: '197.248.1.10', location: 'Nairobi', last_active_at: '2026-12-01T08:00:00Z', is_current: true };
const phone: Session = { id: 's-phone', device_type: 'mobile', browser: 'Chrome', os: 'Android', ip_address: '41.90.2.3', last_active_at: '2026-12-02T09:30:00Z', is_current: false };
const bare: Session = { id: 's-bare', last_active_at: '', is_current: false };

function renderIt() {
  return render(
    <MemoryRouter>
      <SessionManagementPage />
    </MemoryRouter>,
  );
}

function statValue(title: string): string {
  const card = screen.getByText(title).parentElement?.parentElement;
  if (!card) throw new Error(`stat ${title} not found`);
  return card.textContent ?? '';
}

beforeEach(() => {
  sm.sessions = [current, phone, bare];
  sm.isLoading = false;
  sm.error = null;
  sm.revoke.mockReset();
  sm.revokeAll.mockReset();
});

describe('SessionManagementPage', () => {
  it('shows only a progress indicator while sessions load', () => {
    sm.isLoading = true;
    renderIt();
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.queryByText('Session Management')).toBeNull();
  });

  it('shows the load error instead of an empty session list when the inventory fails', () => {
    sm.error = new Error('403');
    renderIt();
    expect(screen.getByText('Failed to load')).toBeInTheDocument();
    expect(screen.getByText('Please try again or contact support.')).toBeInTheDocument();
    expect(screen.queryByText('No other sessions')).toBeNull();
    expect(screen.queryByRole('button', { name: /Logout/ })).toBeNull();
  });

  it('shows session counts, the current device and a row per other session with fallbacks', () => {
    renderIt();
    expect(screen.getByRole('heading', { name: 'Session Management' })).toBeInTheDocument();
    expect(statValue('Active Sessions')).toContain('3');
    expect(statValue('Other Devices')).toContain('2');
    expect(screen.getByText('Firefox on Linux')).toBeInTheDocument();
    expect(screen.getByText('197.248.1.10 • Nairobi')).toBeInTheDocument();
    expect(screen.getByText('2 sessions on other devices')).toBeInTheDocument();
    const rows = screen.getAllByRole('row');
    expect(rows).toHaveLength(3);
    expect(within(rows[1]).getByText('mobile')).toBeInTheDocument();
    expect(within(rows[1]).getByText('Chrome / Android')).toBeInTheDocument();
    expect(within(rows[1]).getByText('41.90.2.3')).toBeInTheDocument();
    expect(within(rows[1]).getByText(format(new Date(phone.last_active_at), 'MMM d, HH:mm'))).toBeInTheDocument();
    expect(within(rows[2]).getByText('Unknown / Unknown')).toBeInTheDocument();
    expect(within(rows[2]).getByText('—')).toBeInTheDocument();
  });

  it('Logout on a row revokes exactly that session id', () => {
    renderIt();
    const rows = screen.getAllByRole('row');
    fireEvent.click(within(rows[1]).getByRole('button', { name: 'Logout' }));
    expect(sm.revoke).toHaveBeenCalledTimes(1);
    expect(sm.revoke).toHaveBeenCalledWith('s-phone');
    expect(sm.revokeAll).not.toHaveBeenCalled();
  });

  it('Logout All Other Devices keeps the current session', () => {
    renderIt();
    fireEvent.click(screen.getByRole('button', { name: 'Logout All Other Devices' }));
    expect(sm.revokeAll).toHaveBeenCalledWith({ keepCurrent: true });
    expect(sm.revoke).not.toHaveBeenCalled();
  });

  it('with only the current session: no bulk logout and an empty other-sessions state', () => {
    sm.sessions = [current];
    renderIt();
    expect(screen.getByText('No other sessions')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Logout All Other Devices' })).toBeNull();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('with no sessions at all shows zero counts and no current-session card', () => {
    sm.sessions = undefined;
    renderIt();
    expect(statValue('Active Sessions')).toContain('0');
    expect(screen.queryByText('Current Session')).toBeNull();
    expect(screen.getByText('No other sessions')).toBeInTheDocument();
  });
});

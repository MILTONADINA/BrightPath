import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

type EventRow = {
  id: string;
  event_type: string;
  severity?: 'low' | 'medium' | 'high' | 'critical';
  description: string;
  ip_address?: string;
  resolved?: boolean;
  created_at: string;
};

const st = vi.hoisted(() => ({
  events: undefined as EventRow[] | undefined,
  isLoading: false,
  error: null as Error | null,
  resolveEvent: vi.fn<(id: string) => void>(),
  hookArgs: [] as unknown[][],
}));

vi.mock('@/hooks/useSecurityEvents', () => ({
  useSecurityEvents: (...args: unknown[]) => {
    st.hookArgs.push(args);
    return { events: st.events, isLoading: st.isLoading, error: st.error, resolveEvent: st.resolveEvent };
  },
}));

import SecurityEventsDashboard from '@/pages/security/SecurityEventsDashboard';

const critical: EventRow = { id: 'ev-1', event_type: 'login_bruteforce', severity: 'critical', description: '30 failed logins', ip_address: '41.90.2.3', resolved: false, created_at: '2026-12-01T09:30:00' };
const medium: EventRow = { id: 'ev-2', event_type: 'mfa_disabled', severity: 'medium', description: 'MFA disabled by user', resolved: true, created_at: '2026-12-02T14:05:00' };
const unlabelled: EventRow = { id: 'ev-3', event_type: 'new_device', description: 'Sign-in from new device', resolved: false, created_at: '2026-12-03T08:00:00' };

const renderPage = () => render(<MemoryRouter><SecurityEventsDashboard /></MemoryRouter>);

function statValue(title: string): string | null {
  const card = screen.getByText(title).closest('.MuiPaper-root');
  if (!(card instanceof HTMLElement)) throw new Error(`no card for ${title}`);
  return within(card).getByText(/^\d+$/).textContent;
}

beforeEach(() => {
  st.events = [critical, medium, unlabelled];
  st.isLoading = false;
  st.error = null;
  st.resolveEvent.mockReset();
  st.hookArgs = [];
});

describe('SecurityEventsDashboard', () => {
  it('reads all events with no filter', () => {
    renderPage();
    expect(st.hookArgs[0]).toEqual([]);
  });

  it('shows only a progress indicator while events load', () => {
    st.isLoading = true;
    renderPage();
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Security Events' })).toBeNull();
  });

  it('shows the load-failure state, not an empty list, when the read fails', () => {
    st.error = new Error('403');
    renderPage();
    expect(screen.getByText('Failed to load')).toBeInTheDocument();
    expect(screen.queryByText('No security events')).toBeNull();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('counts total, unresolved, critical and high/medium events from the data', () => {
    renderPage();
    expect(screen.getByRole('heading', { level: 1, name: 'Security Events' })).toBeInTheDocument();
    expect(statValue('Total Events')).toBe('3');
    expect(statValue('Unresolved')).toBe('2');
    expect(statValue('Critical')).toBe('1');
    expect(statValue('High / Medium')).toBe('1');
    expect(screen.getByText('3 events')).toBeInTheDocument();
  });

  it('renders each event row with date, type, description, severity (default low) and IP fallback', () => {
    renderPage();
    const rows = screen.getAllByRole('row').slice(1);
    expect(rows).toHaveLength(3);
    expect(within(rows[0]).getByText('Dec 1, 9:30 AM')).toBeInTheDocument();
    expect(within(rows[0]).getByText('login_bruteforce')).toBeInTheDocument();
    expect(within(rows[0]).getByText('30 failed logins')).toBeInTheDocument();
    expect(within(rows[0]).getByText('critical')).toBeInTheDocument();
    expect(within(rows[0]).getByText('41.90.2.3')).toBeInTheDocument();
    expect(within(rows[1]).getByText('medium')).toBeInTheDocument();
    expect(within(rows[1]).getByText('-')).toBeInTheDocument();
    expect(within(rows[2]).getByText('low')).toBeInTheDocument();
  });

  it('offers Resolve only on unresolved events and resolves the exact event id', () => {
    renderPage();
    const rows = screen.getAllByRole('row').slice(1);
    expect(within(rows[1]).queryByRole('button', { name: 'Resolve' })).toBeNull();
    expect(screen.getAllByRole('button', { name: 'Resolve' })).toHaveLength(2);
    fireEvent.click(within(rows[2]).getByRole('button', { name: 'Resolve' }));
    expect(st.resolveEvent).toHaveBeenCalledTimes(1);
    expect(st.resolveEvent).toHaveBeenCalledWith('ev-3');
  });

  it('shows the empty state when there are no events', () => {
    st.events = [];
    renderPage();
    expect(screen.getByText('No security events')).toBeInTheDocument();
    expect(statValue('Total Events')).toBe('0');
    expect(screen.queryByRole('table')).toBeNull();
  });
});

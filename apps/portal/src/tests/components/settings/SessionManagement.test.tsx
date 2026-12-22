import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

type Session = {
  id: string;
  user_id: string;
  browser: string;
  os: string;
  ip_address: string;
  user_agent: string;
  device_type?: string;
  is_current: boolean;
  last_active_at?: string;
};

const sm = vi.hoisted(() => ({
  sessions: [] as Session[] | undefined,
  isLoading: false,
  error: null as Error | null,
  revoke: vi.fn(),
  revokeAll: vi.fn(),
  inventory: { isError: false, isSuccess: true, refetch: vi.fn() },
  inventoryUserIds: [] as (string | undefined)[],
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

vi.mock('@/components/settings/use-complete-session-inventory', () => ({
  useSessionInventoryCheck: (userId?: string) => {
    sm.inventoryUserIds.push(userId);
    return sm.inventory;
  },
}));

import { SessionManagement } from '@/components/settings/SessionManagement';

const current: Session = { id: 's-current', user_id: 'u1', browser: 'Firefox', os: 'Linux', ip_address: '197.248.1.10', user_agent: 'Mozilla/5.0 Firefox', is_current: true, last_active_at: '2026-12-01T08:00:00Z' };
const other: Session = { id: 's-other', user_id: 'u1', browser: 'Chrome', os: 'Android', ip_address: '41.90.2.3', user_agent: 'Mozilla/5.0 Chrome Mobile', device_type: 'mobile', is_current: false };

function renderIt() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><SessionManagement /></QueryClientProvider>);
}

beforeEach(() => {
  sm.sessions = [current, other];
  sm.isLoading = false;
  sm.error = null;
  sm.revoke.mockReset();
  sm.revokeAll.mockReset();
  sm.inventory = { isError: false, isSuccess: true, refetch: vi.fn() };
  sm.inventoryUserIds = [];
});

describe('SessionManagement', () => {
  it('shows only a progress indicator while sessions load', () => {
    sm.isLoading = true;
    renderIt();
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.queryByText('Active Sessions')).toBeNull();
  });

  it('shows the error state, not an empty list, when sessions cannot be read', () => {
    sm.error = new Error('sessions read failed');
    renderIt();
    expect(screen.getByText('Sessions unavailable')).toBeInTheDocument();
    expect(screen.queryByText('No active sessions found')).toBeNull();
  });

  it('lists sessions, marks the current one and offers Revoke only for the others', () => {
    renderIt();
    expect(sm.inventoryUserIds[0]).toBe('u1');
    expect(screen.getByText('Firefox on Linux')).toBeInTheDocument();
    expect(screen.getByText('Current Session')).toBeInTheDocument();
    expect(screen.getByText('Chrome on Android')).toBeInTheDocument();
    expect(screen.getByText('Last active —')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Revoke' })).toHaveLength(1);
  });

  it('revokes the chosen session only after confirmation, with the exact session id', async () => {
    renderIt();
    fireEvent.click(screen.getByRole('button', { name: 'Revoke' }));
    expect(sm.revoke).not.toHaveBeenCalled();
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Revoke Session?')).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Revoke Session' }));
    expect(sm.revoke).toHaveBeenCalledTimes(1);
    expect(sm.revoke).toHaveBeenCalledWith('s-other', expect.objectContaining({ onSuccess: expect.any(Function) }));
  });

  it('revokes all other sessions while keeping the current one', () => {
    renderIt();
    fireEvent.click(screen.getByRole('button', { name: 'Revoke All Other Sessions' }));
    expect(sm.revokeAll).toHaveBeenCalledWith({ keepCurrent: true }, expect.objectContaining({ onSuccess: expect.any(Function) }));
  });

  it('with an incomplete inventory, warns and still offers revoke-all even when one session is listed', () => {
    sm.sessions = [current];
    sm.inventory = { isError: true, isSuccess: false, refetch: vi.fn() };
    renderIt();
    expect(screen.getByText('Session inventory is incomplete')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Revoke All Other Sessions' })).toBeInTheDocument();
    expect(screen.queryByText('No active sessions found')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry inventory' }));
    expect(sm.inventory.refetch).toHaveBeenCalledTimes(1);
  });

  it('shows the empty state only when the inventory is confirmed complete', () => {
    sm.sessions = [];
    renderIt();
    expect(screen.getByText('No active sessions found')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Revoke All Other Sessions' })).toBeNull();
  });
});

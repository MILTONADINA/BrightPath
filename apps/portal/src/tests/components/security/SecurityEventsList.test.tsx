import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

type SecurityEvent = { id: string; event_type: string; severity: string; description: string; created_at: string };

const hook = vi.hoisted(() => ({
  events: [] as SecurityEvent[] | undefined,
  isLoading: false,
  error: null as Error | null,
  resolveEvent: vi.fn<(id: string) => void>(),
  filters: [] as unknown[],
}));

vi.mock('@/hooks/useSecurityEvents', () => ({
  useSecurityEvents: (filters: unknown) => {
    hook.filters.push(filters);
    return { events: hook.events, isLoading: hook.isLoading, error: hook.error, resolveEvent: hook.resolveEvent };
  },
}));

import { SecurityEventsList } from '@/components/security/SecurityEventsList';

const created_at = new Date().toISOString();
const critical: SecurityEvent = { id: 'e-crit', event_type: 'brute_force', severity: 'critical', description: '20 failed sign-ins', created_at };
const low: SecurityEvent = { id: 'e-low', event_type: 'new_device', severity: 'low', description: 'Sign-in from a new device', created_at };

beforeEach(() => {
  hook.events = [];
  hook.isLoading = false;
  hook.error = null;
  hook.resolveEvent.mockReset();
  hook.filters = [];
});

describe('SecurityEventsList', () => {
  it('reads only unresolved events', () => {
    render(<SecurityEventsList />);
    expect(hook.filters[0]).toEqual({ resolved: false });
  });

  it('shows a loading message while events load', () => {
    hook.isLoading = true;
    render(<SecurityEventsList />);
    expect(screen.getByText('Loading security events...')).toBeInTheDocument();
    expect(screen.queryByText('No active security events')).toBeNull();
  });

  it('shows the error state, never the all-clear, when the read fails', () => {
    hook.error = new Error('security events read failed');
    render(<SecurityEventsList />);
    expect(screen.getByText('Security events unavailable')).toBeInTheDocument();
    expect(screen.queryByText('No active security events')).toBeNull();
  });

  it('shows the all-clear empty state when there are no unresolved events', () => {
    render(<SecurityEventsList />);
    expect(screen.getByText('No active security events')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /resolve/i })).toBeNull();
  });

  it('lists each event with its type, severity badge and description', () => {
    hook.events = [critical, low];
    render(<SecurityEventsList />);
    expect(screen.getByText('brute_force')).toBeInTheDocument();
    expect(screen.getByText('Critical')).toBeInTheDocument();
    expect(screen.getByText('20 failed sign-ins')).toBeInTheDocument();
    expect(screen.getByText('new_device')).toBeInTheDocument();
    expect(screen.getByText('Info')).toBeInTheDocument();
  });

  it('shows a backend high-severity event as Warning, not Info', () => {
    hook.events = [{ id: 'e-high', event_type: 'privilege_change', severity: 'high', description: 'Role escalated', created_at }];
    render(<SecurityEventsList />);
    expect(screen.getByText('Warning')).toBeInTheDocument();
    expect(screen.queryByText('Info')).toBeNull();
  });

  it('resolves exactly the event whose Resolve button is pressed', () => {
    hook.events = [critical, low];
    render(<SecurityEventsList />);
    const buttons = screen.getAllByRole('button', { name: /resolve/i });
    expect(buttons).toHaveLength(2);
    fireEvent.click(buttons[0]);
    expect(hook.resolveEvent).toHaveBeenCalledTimes(1);
    expect(hook.resolveEvent).toHaveBeenCalledWith('e-crit');
  });
});

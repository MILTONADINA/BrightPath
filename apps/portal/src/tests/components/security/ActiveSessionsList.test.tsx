import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';

type Session = { id: string; user_agent?: string; ip_address?: string; last_active_at: string };

const hook = vi.hoisted(() => ({
  sessions: [] as Session[] | undefined,
  isLoading: false,
  error: null as Error | null,
  revokeSession: vi.fn<(id: string) => void>(),
  revokeAllSessions: vi.fn<() => void>(),
}));

vi.mock('@/hooks/useUserSessions', () => ({
  useUserSessions: () => ({
    sessions: hook.sessions,
    isLoading: hook.isLoading,
    error: hook.error,
    revokeSession: hook.revokeSession,
    revokeAllSessions: hook.revokeAllSessions,
  }),
}));

import { ActiveSessionsList } from '@/components/security/ActiveSessionsList';

const now = new Date().toISOString();
const laptop: Session = { id: 's-laptop', user_agent: 'Firefox/120 (X11; Linux)', ip_address: '197.248.1.10', last_active_at: now };
const phone: Session = { id: 's-phone', user_agent: 'Chrome/119 Mobile Safari', ip_address: undefined, last_active_at: now };

beforeEach(() => {
  hook.sessions = [];
  hook.isLoading = false;
  hook.error = null;
  hook.revokeSession.mockReset();
  hook.revokeAllSessions.mockReset();
});

describe('ActiveSessionsList', () => {
  it('shows a loading message and no sessions while sessions load', () => {
    hook.isLoading = true;
    hook.sessions = [laptop];
    render(<ActiveSessionsList />);
    expect(screen.getByText('Loading sessions...')).toBeInTheDocument();
    expect(screen.queryByText('197.248.1.10')).toBeNull();
  });

  it('lists each session with its device, IP (or Unknown IP) and recency', () => {
    hook.sessions = [laptop, phone];
    render(<ActiveSessionsList />);
    expect(screen.getByText('Active Sessions')).toBeInTheDocument();
    expect(screen.getByText('Firefox/120')).toBeInTheDocument();
    expect(screen.getByText('197.248.1.10')).toBeInTheDocument();
    expect(screen.getByText('Chrome/119')).toBeInTheDocument();
    expect(screen.getByText('Unknown IP')).toBeInTheDocument();
    expect(screen.getAllByText(/^Last active .* ago$/)).toHaveLength(2);
  });

  it('revokes exactly the session whose revoke control is pressed', () => {
    hook.sessions = [laptop, phone];
    render(<ActiveSessionsList />);
    const buttons = screen.getAllByRole('button', { name: 'Revoke session' });
    expect(buttons).toHaveLength(2);
    fireEvent.click(buttons[1]);
    expect(hook.revokeSession).toHaveBeenCalledTimes(1);
    expect(hook.revokeSession).toHaveBeenCalledWith('s-phone');
    expect(hook.revokeAllSessions).not.toHaveBeenCalled();
  });

  it('offers no revoke-all control for a single session', () => {
    hook.sessions = [laptop];
    render(<ActiveSessionsList />);
    expect(screen.queryByRole('button', { name: 'Revoke All Sessions' })).toBeNull();
  });

  it('revokes all sessions only after the confirmation is accepted', async () => {
    hook.sessions = [laptop, phone];
    render(<ActiveSessionsList />);
    fireEvent.click(screen.getByRole('button', { name: 'Revoke All Sessions' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Revoke all sessions?')).toBeInTheDocument();
    expect(hook.revokeAllSessions).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Revoke All' }));
    expect(hook.revokeAllSessions).toHaveBeenCalledTimes(1);
    expect(hook.revokeSession).not.toHaveBeenCalled();
  });

  it('shows the error state, not an empty card, when the session read fails', () => {
    hook.error = new Error('sessions read failed');
    render(<ActiveSessionsList />);
    expect(screen.getByText('Sessions unavailable')).toBeInTheDocument();
    expect(screen.queryByText('No active sessions')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Revoke session' })).toBeNull();
  });

  it('says there are no active sessions when the read returns none', () => {
    render(<ActiveSessionsList />);
    expect(screen.getByText('No active sessions')).toBeInTheDocument();
  });
});

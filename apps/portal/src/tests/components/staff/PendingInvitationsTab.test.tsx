import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { readFileSync } from 'fs';
import path from 'path';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

/**
 * O-21-2 / DC-3: the pending-invitations tab is a read-only list. It never
 * calls the legacy '@/lib/api/invitations' resend/cancel endpoints; issue and
 * revoke happen on the identity invitations page, and there is no resend.
 */

const legacy = vi.hoisted(() => ({
  resendInvitation: vi.fn(),
  cancelInvitation: vi.fn(),
}));
vi.mock('@/lib/api/invitations', () => legacy);

vi.mock('@/lib/api/staff', () => ({
  fetchPendingInvitations: vi.fn(),
}));

import {
  IDENTITY_INVITATIONS_PATH,
  PendingInvitationsTab,
} from '@/components/staff/PendingInvitationsTab';
import { fetchPendingInvitations } from '@/lib/api/staff';

const wrap = (ui: React.ReactElement) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
};

const pendingPage = (rows: unknown[], nextCursor: string | null = null) =>
  ({
    data: rows,
    meta: { total: rows.length, limit: 25, hasMore: nextCursor !== null, nextCursor },
  }) as never;

const row = {
  id: 'inv-1',
  display_name: 'Amina Diallo',
  username: 'amina.diallo',
  role: 'teacher',
  email: 'amina@example.test',
  phone: null,
  expires_at: new Date(Date.now() + 86_400_000).toISOString(),
  created_at: new Date(Date.now() - 3_600_000).toISOString(),
};

describe('PendingInvitationsTab (O-21-2 / DC-3)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(fetchPendingInvitations).mockResolvedValue(pendingPage([row]));
  });

  it('lists pending invitations read-only, with no resend or cancel action', async () => {
    wrap(<PendingInvitationsTab />);
    expect(await screen.findByText('Amina Diallo')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /resend/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /cancel/i })).toBeNull();
    expect(legacy.resendInvitation).not.toHaveBeenCalled();
    expect(legacy.cancelInvitation).not.toHaveBeenCalled();
  });

  it('points issue and revoke to the identity invitations page', async () => {
    wrap(<PendingInvitationsTab />);
    const link = await screen.findByRole('link', { name: /open invitations/i });
    expect(link).toHaveAttribute('href', IDENTITY_INVITATIONS_PATH);
    expect(IDENTITY_INVITATIONS_PATH).toBe('/identity/invitations');
  });

  it('shows the empty state without any legacy call', async () => {
    vi.mocked(fetchPendingInvitations).mockResolvedValue(pendingPage([]));
    wrap(<PendingInvitationsTab />);
    expect(await screen.findByText('No pending invitations')).toBeInTheDocument();
    await waitFor(() => expect(fetchPendingInvitations).toHaveBeenCalledTimes(1));
    expect(legacy.resendInvitation).not.toHaveBeenCalled();
    expect(legacy.cancelInvitation).not.toHaveBeenCalled();
  });

  it('the component source no longer imports the legacy invitations client', () => {
    const file = path.resolve(__dirname, '../../../components/staff/PendingInvitationsTab.tsx');
    const text = readFileSync(file, 'utf8');
    expect(text).not.toMatch(/@\/lib\/api\/invitations/);
    expect(text).not.toMatch(/resendInvitation|cancelInvitation/);
  });
});

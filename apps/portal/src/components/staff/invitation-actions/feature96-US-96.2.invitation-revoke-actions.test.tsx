/**
 * Feature 96 US-96.2 / FR-007 (BP-INVITATION-REVOKE-AC-001) — portal
 * invitations list: Revoke and Re-issue row actions.
 *
 * - Actors without the capability see no action (deny by default).
 * - The confirm dialog states the emailed link stops working immediately.
 * - Calls carry intent_id, base_version (row version) and reason_class, and
 *   the Idempotency-Key header equals the intent id.
 * - A refusal shows error text with the stable code (INVITATION.NOT_REVOCABLE).
 * - Status chips show text + icon for Pending, Accepted, Revoked, Expired.
 * - Focus returns to the row after the action.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { ReactElement } from 'react';

const auth = vi.hoisted(() => ({ roles: ['admin'] as string[] }));
const toastSpy = vi.hoisted(() => vi.fn());
const http = vi.hoisted(() => ({ post: vi.fn() }));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ hasRole: (role: string) => auth.roles.includes(role) }),
}));
vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: toastSpy }) }));
vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));
vi.mock('@/lib/api/staff', () => ({ fetchPendingInvitations: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: http }));

import { PendingInvitationsTab } from '@/components/staff/PendingInvitationsTab';
import { fetchPendingInvitations } from '@/lib/api/staff';
import { InvitationStatusChip } from './InvitationStatusChip';
import { invitationDisplayStatus } from './invitation-actions-model';

const INVITE = {
  id: 'inv-1',
  tenant_id: 'tenant-1',
  invited_by: 'user-1',
  username: 'jane',
  display_name: 'Jane Teacher',
  email: 'jane@school.test',
  phone: null,
  role: 'teacher',
  department_id: null,
  class_id: null,
  status: 'pending',
  created_at: '2026-11-10T00:00:00.000Z',
  expires_at: '2099-11-13T00:00:00.000Z',
  accepted_at: null,
  tenant_note: null,
  version: '1794268800000',
};

function page(rows: unknown[]) {
  return { data: rows, meta: { total: rows.length, limit: 25, hasMore: false, nextCursor: null } } as never;
}

function wrap(ui: ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<MemoryRouter><QueryClientProvider client={qc}>{ui}</QueryClientProvider></MemoryRouter>);
}

async function confirmWithReason(action: 'Revoke' | 'Re-issue') {
  fireEvent.click(await screen.findByLabelText(`${action} invitation for Jane Teacher`));
  expect(
    await screen.findByText(/The emailed link will stop working immediately/),
  ).toBeTruthy();
  fireEvent.mouseDown(screen.getByRole('combobox'));
  fireEvent.click(await screen.findByRole('option', { name: 'Wrong recipient' }));
  fireEvent.click(screen.getByRole('button', { name: action }));
}

describe('Feature 96 US-96.2 — invitation Revoke and Re-issue actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    auth.roles = ['admin'];
    vi.mocked(fetchPendingInvitations).mockResolvedValue(page([INVITE]));
  });

  it('hides both actions from an actor without the capability (deny by default)', async () => {
    auth.roles = ['teacher'];
    wrap(<PendingInvitationsTab />);
    expect(await screen.findByText('Jane Teacher')).toBeTruthy();
    expect(screen.queryByLabelText('Revoke invitation for Jane Teacher')).toBeNull();
    expect(screen.queryByLabelText('Re-issue invitation for Jane Teacher')).toBeNull();
  });

  it('revoke sends intent_id, base_version and reason_class with a matching Idempotency-Key', async () => {
    http.post.mockResolvedValue({ data: { invitation_id: 'inv-1', status: 'revoked', version: '2' } });
    wrap(<PendingInvitationsTab />);
    await confirmWithReason('Revoke');

    await waitFor(() => expect(http.post).toHaveBeenCalledTimes(1));
    const [url, body, config] = http.post.mock.calls[0];
    expect(url).toBe('/invitations/inv-1/revoke');
    expect(body).toMatchObject({ base_version: INVITE.version, reason_class: 'wrong_recipient' });
    expect(body.intent_id).toMatch(/^[0-9a-f-]{36}$/);
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    await waitFor(() =>
      expect(toastSpy).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Invitation revoked. The emailed link no longer works.' }),
      ),
    );
  });

  it('re-issue posts to the reissue route (revoke plus a new invitation), never /resend', async () => {
    http.post.mockResolvedValue({
      data: {
        invitation_id: 'inv-2',
        replaced_invitation_id: 'inv-1',
        status: 'pending',
        expires_at: '2099-11-16T00:00:00.000Z',
        version: '3',
        delivery_confirmed: false,
      },
    });
    wrap(<PendingInvitationsTab />);
    await confirmWithReason('Re-issue');

    await waitFor(() => expect(http.post).toHaveBeenCalledTimes(1));
    expect(http.post.mock.calls[0][0]).toBe('/invitations/inv-1/reissue');
    expect(http.post.mock.calls.some(([u]) => String(u).includes('/resend'))).toBe(false);
    await waitFor(() =>
      expect(toastSpy).toHaveBeenCalledWith(
        expect.objectContaining({ title: expect.stringContaining('delivery is not confirmed') }),
      ),
    );
  });

  it('shows the stable code when the server refuses (accept or another revoke won)', async () => {
    http.post.mockRejectedValue({
      response: { status: 409, data: { code: 'INVITATION.NOT_REVOCABLE' } },
    });
    wrap(<PendingInvitationsTab />);
    await confirmWithReason('Revoke');

    expect(await screen.findByText(/can no longer be changed/)).toBeTruthy();
    expect(screen.getByText('Code: INVITATION.NOT_REVOCABLE')).toBeTruthy();
  });

  it('replays the same intent when the confirm is retried after a lost answer', async () => {
    http.post.mockRejectedValueOnce(new Error('network')).mockResolvedValueOnce({
      data: { invitation_id: 'inv-1', status: 'revoked', version: '2' },
    });
    wrap(<PendingInvitationsTab />);
    await confirmWithReason('Revoke');
    expect(await screen.findByText(/No answer arrived/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Revoke' }));

    await waitFor(() => expect(http.post).toHaveBeenCalledTimes(2));
    expect(http.post.mock.calls[1][1].intent_id).toBe(http.post.mock.calls[0][1].intent_id);
  });

  it('returns focus to the row after the dialog closes', async () => {
    wrap(<PendingInvitationsTab />);
    fireEvent.click(await screen.findByLabelText('Revoke invitation for Jane Teacher'));
    fireEvent.click(await screen.findByRole('button', { name: 'Keep invitation' }));

    const row = screen.getByText('Jane Teacher').closest('tr');
    await waitFor(() => expect(document.activeElement).toBe(row));
  });

  it('status chips carry text for all four states, never colour alone', () => {
    const now = new Date('2026-11-12T00:00:00Z');
    expect(invitationDisplayStatus('pending', '2026-11-13T00:00:00Z', now)).toBe('pending');
    expect(invitationDisplayStatus('pending', '2026-11-11T00:00:00Z', now)).toBe('expired');
    expect(invitationDisplayStatus('accepted', '2026-11-11T00:00:00Z', now)).toBe('accepted');
    expect(invitationDisplayStatus('revoked', '2026-11-13T00:00:00Z', now)).toBe('revoked');
    for (const [status, label] of [
      ['pending', 'Pending'],
      ['accepted', 'Accepted'],
      ['revoked', 'Revoked'],
      ['expired', 'Expired'],
    ] as const) {
      const { unmount, container } = render(<InvitationStatusChip status={status} />);
      expect(screen.getByText(label)).toBeTruthy();
      expect(container.querySelector('svg')).not.toBeNull();
      unmount();
    }
  });
});

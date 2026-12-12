/**
 * Feature 96 US-96.2 / FR-007 (BP-INVITATION-REVOKE-AC-001) — portal
 * identity invitation form: revoke and issue a fresh invitation.
 * Cutover: 5ee7b8c8a3 (feature 21 FR-019/020/026, O-21-2/DC-3).
 * The legacy list is read-only even for administrators; never restore its
 * plaintext-token mutation routes to satisfy the old feature-96 fixture.
 *
 * - Actors without the capability see no action (deny by default).
 * - The confirm dialog states the emailed link stops working immediately.
 * - Calls carry intent_id and expected_version (the identity CAS version), and
 *   the Idempotency-Key header equals the intent id.
 * - A refusal maps the registered identity code to neutral, non-leaking copy.
 * - Status chips show text + icon for Pending, Accepted, Revoked, Expired.
 * - Focus returns to the trigger after cancelling.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { ReactElement } from 'react';

const auth = vi.hoisted(() => ({ roles: ['admin'] as string[] }));
const http = vi.hoisted(() => ({ post: vi.fn() }));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ hasRole: (role: string) => auth.roles.includes(role) }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));
vi.mock('@/lib/api/staff', () => ({ fetchPendingInvitations: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: http }));

import { PendingInvitationsTab } from '@/components/staff/PendingInvitationsTab';
import { fetchPendingInvitations } from '@/lib/api/staff';
import { InvitationStatusChip } from './InvitationStatusChip';
import { invitationDisplayStatus } from './invitation-actions-model';
import { InviteStaffForm } from '@/components/identity/InviteStaffForm';
import { useInviteStaff } from '@/pages/identity/useInviteStaff';
import type { IdentityInvitationIssued } from '@/lib/api/identity/identity-api-types';

const ISSUED: IdentityInvitationIssued = {
  id: 'inv-1', state: 'pending', version: 1, expires_at: '2099-11-13T00:00:00.000Z',
};

// Component boundary fixture only: production receives no ceiling options yet
// and stays disabled. These are explicit server-returned choices, not roles.
function IdentityInvitationHarness() {
  const invite = useInviteStaff();
  return <InviteStaffForm
    state={{ kind: 'ready', data: {
      schools: [{ value: 'school-1', label: 'School one' }],
      ceilingOptions: [{ value: 'ceiling-1', label: 'Teacher access' }],
    } }}
    online
    submitting={invite.submitting}
    result={invite.result}
    onSubmit={invite.submit}
    onRevoke={invite.revoke}
  />;
}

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

async function issueInvitation() {
  http.post.mockResolvedValueOnce({ data: ISSUED });
  wrap(<IdentityInvitationHarness />);
  await userEvent.type(screen.getByLabelText(/Email address/), 'jane@school.test');
  await userEvent.click(screen.getByRole('button', { name: 'Send invitation' }));
  expect(await screen.findByTestId('identity-invite-issued')).toHaveTextContent('The link stops working on');
}

async function confirmRevoke() {
  await userEvent.click(screen.getByRole('button', { name: 'Revoke invitation' }));
  const dialog = await screen.findByRole('dialog', { name: 'Revoke this invitation?' });
  expect(dialog).toHaveTextContent('The link will stop working. You can send a new invitation later.');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Revoke invitation' }));
}

describe('Feature 96 US-96.2 — invitation Revoke and Re-issue actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    http.post.mockReset();
    auth.roles = ['admin'];
    vi.mocked(fetchPendingInvitations).mockResolvedValue(page([INVITE]));
  });

  it.each(['teacher', 'admin'])('keeps the legacy list read-only for %s and hands off to identity', async (role) => {
    auth.roles = [role];
    wrap(<PendingInvitationsTab />);
    expect(await screen.findByText('Jane Teacher')).toBeTruthy();
    expect(screen.queryByLabelText('Revoke invitation for Jane Teacher')).toBeNull();
    expect(screen.queryByLabelText('Re-issue invitation for Jane Teacher')).toBeNull();
    expect(screen.getByRole('link', { name: 'Open invitations' })).toHaveAttribute('href', '/identity/invitations');
    expect(http.post).not.toHaveBeenCalled();
  });

  it('identity revoke sends intent_id and expected_version with a matching Idempotency-Key', async () => {
    await issueInvitation();
    http.post.mockResolvedValueOnce({ data: { ...ISSUED, state: 'revoked', version: 2 } });
    await confirmRevoke();

    await waitFor(() => expect(http.post).toHaveBeenCalledTimes(2));
    const [url, body, config] = http.post.mock.calls[1];
    expect(url).toBe('/identity/invitations/inv-1/revoke');
    expect(body).toEqual({ expected_version: ISSUED.version, intent_id: expect.any(String) });
    expect(body.intent_id).toMatch(/^[0-9a-f-]{36}$/);
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(await screen.findByText('The invitation was revoked. The link no longer works.')).toBeInTheDocument();
  });

  it('re-issue is identity revoke followed by a fresh issue, never a legacy reissue or resend', async () => {
    await issueInvitation();
    http.post.mockResolvedValueOnce({ data: { ...ISSUED, state: 'revoked', version: 2 } });
    await confirmRevoke();
    await screen.findByText('The invitation was revoked. The link no longer works.');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    http.post.mockResolvedValueOnce({ data: { ...ISSUED, id: 'inv-2' } });
    await userEvent.click(screen.getByRole('button', { name: 'Send invitation' }));

    await waitFor(() => expect(http.post).toHaveBeenCalledTimes(3));
    expect(http.post.mock.calls.map(([url]) => url)).toEqual([
      '/identity/invitations', '/identity/invitations/inv-1/revoke', '/identity/invitations',
    ]);
    expect(http.post.mock.calls.some(([u]) => String(u).includes('/resend'))).toBe(false);
    const [, first, firstConfig] = http.post.mock.calls[0];
    const [, fresh, freshConfig] = http.post.mock.calls[2];
    expect(fresh).toEqual({ ...first, intent_id: expect.any(String) });
    expect(fresh.intent_id).not.toBe(first.intent_id);
    expect(firstConfig.headers['Idempotency-Key']).toBe(first.intent_id);
    expect(freshConfig.headers['Idempotency-Key']).toBe(fresh.intent_id);
    expect(await screen.findByText('Invitation created. Copy the link now and give it to the person. It is shown once.')).toBeInTheDocument();
  });

  it('maps the registered identity conflict to neutral copy without echoing server details', async () => {
    await issueInvitation();
    http.post.mockRejectedValueOnce({
      response: { status: 409, data: { error: { code: 'IDENTITY.INVITATION.CONFLICT', message: 'SECRET_ACCEPTED_RECIPIENT' } } },
    });
    await confirmRevoke();

    expect(await screen.findByText('This changed while you were working')).toBeInTheDocument();
    expect(screen.getByText('Someone else changed this. Reload to see the latest version, then try again.')).toBeInTheDocument();
    expect(screen.queryByText(/SECRET_ACCEPTED_RECIPIENT|INVITATION.NOT_REVOCABLE/)).not.toBeInTheDocument();
  });

  it('replays the same intent when the confirm is retried after a lost answer', async () => {
    await issueInvitation();
    http.post.mockRejectedValueOnce(new Error('network')).mockResolvedValueOnce({
      data: { ...ISSUED, state: 'revoked', version: 2 },
    });
    await confirmRevoke();
    expect(await screen.findByTestId('identity-indeterminate')).toHaveTextContent("We didn't get an answer, so we don't know if this worked.");
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    await waitFor(() => expect(http.post).toHaveBeenCalledTimes(3));
    expect(http.post.mock.calls[2][1]).toEqual(http.post.mock.calls[1][1]);
    expect(http.post.mock.calls[2][2].headers['Idempotency-Key']).toBe(http.post.mock.calls[1][2].headers['Idempotency-Key']);
    expect(await screen.findByText('The invitation was revoked. The link no longer works.')).toBeInTheDocument();
  });

  it('returns focus to the identity revoke trigger after cancelling the dialog', async () => {
    await issueInvitation();
    const trigger = screen.getByRole('button', { name: 'Revoke invitation' });
    await userEvent.click(trigger);
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(document.activeElement).toBe(trigger));
    expect(http.post).toHaveBeenCalledTimes(1);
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

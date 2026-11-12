import { beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => vi.fn(),
    useParams: () => ({}),
    useSearchParams: () => [new URLSearchParams(), vi.fn()],
    useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }),
  };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' },
    roles: [{ role: 'admin' }],
    hasRole: () => true,
    isLoading: false,
    user: { id: 'u1' },
    tenantId: 't1',
    getCurrentTenantId: () => 't1',
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

const toastSpy = vi.hoisted(() => vi.fn());
vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: toastSpy }) }));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' },
    roles: [{ role: 'admin' }],
    hasRole: () => true,
    isLoading: false,
    user: { id: 'u1' },
    tenantId: 't1',
    getCurrentTenantId: () => 't1',
  }),
}));

vi.mock('@/lib/api/invitation-revoke', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/invitation-revoke')>()),
  revokeInvitation: vi.fn(),
  reissueInvitation: vi.fn(),
}));

vi.mock('@/lib/api/staff', () => ({
  fetchPendingInvitations: vi.fn(),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => (
    <div data-testid="card" {...props}>
      {children}
    </div>
  ),
  CardContent: ({ children, ...props }: any) => (
    <div data-testid="cardcontent" {...props}>
      {children}
    </div>
  ),
  CardHeader: ({ children, ...props }: any) => (
    <div data-testid="cardheader" {...props}>
      {children}
    </div>
  ),
  CardTitle: ({ children, ...props }: any) => (
    <div data-testid="cardtitle" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => (
    <div data-testid="button" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => (
    <div data-testid="badge" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/ui/confirmation-dialog', () => ({
  ConfirmationDialog: ({ children, ...props }: any) => (
    <div data-testid="confirmationdialog" {...props}>
      {children}
    </div>
  ),
}));

import { PendingInvitationsTab } from '@/components/staff/PendingInvitationsTab';
import { fetchPendingInvitations } from '@/lib/api/staff';
import { reissueInvitation } from '@/lib/api/invitation-revoke';

const wrap = (ui: React.ReactElement) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );
};

describe('PendingInvitationsTab', () => {
  // The fetcher returns one cursor page: { data, meta }.
  const pendingPage = (rows: unknown[], nextCursor: string | null = null) =>
    ({
      data: rows,
      meta: { total: rows.length, limit: 25, hasMore: nextCursor !== null, nextCursor },
    }) as never;

  beforeEach(() => {
    vi.mocked(fetchPendingInvitations).mockResolvedValue(pendingPage([]));
  });

  it('renders PendingInvitationsTab without crashing', () => {
    const { container } = wrap(<PendingInvitationsTab />);
    expect(container).toBeTruthy();
  });

  it('never renders a temporary-password column or stale credential value', async () => {
    vi.mocked(fetchPendingInvitations).mockResolvedValue(pendingPage([
      {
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
        created_at: '2026-07-30T00:00:00.000Z',
        expires_at: '2026-08-06T00:00:00.000Z',
        accepted_at: null,
        tenant_note: null,
        // Simulate a stale pre-redesign response. The UI must ignore it.
        temp_password: 'LegacyPass123!',
      } as never,
    ]));

    wrap(<PendingInvitationsTab />);

    expect(await screen.findByText('Jane Teacher')).toBeTruthy();
    expect(screen.queryByText('Temp Password')).toBeNull();
    expect(screen.queryByText('LegacyPass123!')).toBeNull();
  });

  it('renders a read failure instead of the successful empty state', async () => {
    vi.mocked(fetchPendingInvitations).mockRejectedValueOnce(new Error('offline'));
    wrap(<PendingInvitationsTab />);
    expect(await screen.findByText('Failed to load pending invitations')).toBeTruthy();
    expect(screen.queryByText('No pending invitations')).toBeNull();
  });

  it('loads the next page through the cursor when Load more is pressed', async () => {
    const row = (id: string, name: string) =>
      ({
        id,
        tenant_id: 'tenant-1',
        invited_by: 'user-1',
        username: name.toLowerCase().replace(' ', '.'),
        display_name: name,
        email: `${id}@school.test`,
        phone: null,
        role: 'teacher',
        department_id: null,
        class_id: null,
        status: 'pending',
        created_at: '2026-07-30T00:00:00.000Z',
        expires_at: '2099-08-06T00:00:00.000Z',
        accepted_at: null,
        tenant_note: null,
      }) as never;
    vi.mocked(fetchPendingInvitations)
      .mockResolvedValueOnce(pendingPage([row('inv-1', 'Jane Teacher')], 'cursor-1'))
      .mockResolvedValueOnce(pendingPage([row('inv-2', 'Omar Teacher')]));

    wrap(<PendingInvitationsTab />);
    expect(await screen.findByText('Jane Teacher')).toBeTruthy();
    fireEvent.click(await screen.findByText('Load more'));

    expect(await screen.findByText('Omar Teacher')).toBeTruthy();
    expect(fetchPendingInvitations).toHaveBeenLastCalledWith('cursor-1');
    expect(screen.getByText('Jane Teacher')).toBeTruthy();
    expect(screen.queryByText('Load more')).toBeNull();
  });

  it('re-issue (revoke plus a new invitation) says the old link no longer works', async () => {
    vi.mocked(fetchPendingInvitations).mockResolvedValue(pendingPage([
      {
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
        created_at: '2026-07-30T00:00:00.000Z',
        expires_at: '2099-08-06T00:00:00.000Z',
        accepted_at: null,
        tenant_note: null,
        version: '1785000000000',
      } as never,
    ]));
    vi.mocked(reissueInvitation).mockResolvedValue({
      invitation_id: 'inv-2',
      replaced_invitation_id: 'inv-1',
      status: 'pending',
      expires_at: '2099-08-09T00:00:00.000Z',
      version: '1785000000001',
      delivery_confirmed: true,
    });

    wrap(<PendingInvitationsTab />);
    fireEvent.click(await screen.findByLabelText('Re-issue invitation for Jane Teacher'));
    fireEvent.mouseDown(await screen.findByRole('combobox'));
    fireEvent.click(await screen.findByRole('option', { name: 'Wrong recipient' }));
    fireEvent.click(screen.getByRole('button', { name: 'Re-issue' }));

    await waitFor(() =>
      expect(toastSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'A new invitation was issued. The old link no longer works.',
        }),
      ),
    );
    expect(screen.queryByLabelText('Resend invitation')).toBeNull();
  });
});

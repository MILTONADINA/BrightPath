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

vi.mock('@/lib/api/invitations', () => ({
  resendInvitation: vi.fn(),
  cancelInvitation: vi.fn(),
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
import { resendInvitation } from '@/lib/api/invitations';

const wrap = (ui: React.ReactElement) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );
};

describe('PendingInvitationsTab', () => {
  beforeEach(() => {
    vi.mocked(fetchPendingInvitations).mockResolvedValue([]);
  });

  it('renders PendingInvitationsTab without crashing', () => {
    const { container } = wrap(<PendingInvitationsTab />);
    expect(container).toBeTruthy();
  });

  it('never renders a temporary-password column or stale credential value', async () => {
    vi.mocked(fetchPendingInvitations).mockResolvedValue([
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
    ]);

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

  it('resend toast says a new link was sent and the old link no longer works', async () => {
    vi.mocked(fetchPendingInvitations).mockResolvedValue([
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
      } as never,
    ]);
    vi.mocked(resendInvitation).mockResolvedValue({ success: true });

    wrap(<PendingInvitationsTab />);
    fireEvent.click(await screen.findByLabelText('Resend invitation'));

    await waitFor(() =>
      expect(toastSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Invitation Resent',
          description: 'A new invitation link was sent. The previous link no longer works.',
        }),
      ),
    );
    expect(toastSpy).not.toHaveBeenCalledWith(
      expect.objectContaining({ description: 'Expiry extended by 72 hours' }),
    );
  });
});

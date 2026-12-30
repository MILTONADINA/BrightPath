import { beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, type }: { children: React.ReactNode; onClick?: () => void; disabled?: boolean; type?: 'submit' | 'button' }) => (
    <button onClick={onClick} disabled={disabled} type={type ?? 'button'}>{children}</button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => <div data-testid="input" {...props}>{children}</div>
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ children, ...props }: any) => <div data-testid="textarea" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/confirmation-dialog', () => ({
  ConfirmationDialog: ({ open, title, onConfirm }: { open: boolean; title: string; onConfirm: () => void }) =>
    open ? (
      <div data-testid="confirmationdialog">
        {title}
        <button onClick={onConfirm}>Confirm cancel</button>
      </div>
    ) : null,
}));

const pt = vi.hoisted(() => ({
  current: { data: null as null | Record<string, unknown>, isLoading: false },
  create: vi.fn(),
  cancel: vi.fn(),
}));
vi.mock('@/hooks/usePrincipalTransfer', () => ({
  useCurrentTransferRequest: () => pt.current,
  useCreateTransferRequest: () => ({ mutate: pt.create, isPending: false }),
  useCancelTransferRequest: () => ({ mutateAsync: pt.cancel, isPending: false }),
  transferCreationAvailable: false,
}));

import { PrincipalTransferSection } from '@/components/settings/PrincipalTransferSection';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('PrincipalTransferSection', () => {
  beforeEach(() => {
    pt.current = { data: null, isLoading: false };
    pt.create.mockReset();
    pt.cancel.mockReset().mockResolvedValue(undefined);
  });

  it('shows only a progress indicator while the current request loads', () => {
    pt.current = { data: null, isLoading: true };
    const { getByRole, queryByText } = wrap(<PrincipalTransferSection />);
    expect(getByRole('progressbar')).toBeInTheDocument();
    expect(queryByText('Principal Transfer')).toBeNull();
  });

  it('offers the request form with submission disabled because creation is not available here', () => {
    const { getByText, getByRole } = wrap(<PrincipalTransferSection />);
    expect(getByText('Principal Transfer')).toBeInTheDocument();
    expect(getByText('New Principal Email *')).toBeInTheDocument();
    expect(getByRole('button', { name: 'Submit Request' })).toBeDisabled();
    expect(pt.create).not.toHaveBeenCalled();
  });

  it('shows a pending request and cancels it only after confirmation', async () => {
    pt.current = {
      isLoading: false,
      data: { id: 'req-1', status: 'pending', created_at: '2026-03-01T10:00:00Z', reason: 'Retiring', to_principal: { email: 'new.head@school.ke' } },
    };
    const { getByText, getByRole, queryByText } = wrap(<PrincipalTransferSection />);
    expect(getByText('Pending Approval')).toBeInTheDocument();
    expect(getByText('new.head@school.ke')).toBeInTheDocument();
    expect(getByText('Retiring')).toBeInTheDocument();
    expect(queryByText('New Principal Email *')).toBeNull();

    fireEvent.click(getByRole('button', { name: 'Cancel Request' }));
    expect(getByText('Cancel Principal Transfer Request')).toBeInTheDocument();
    expect(pt.cancel).not.toHaveBeenCalled();

    fireEvent.click(getByRole('button', { name: 'Confirm cancel' }));
    await waitFor(() => expect(pt.cancel).toHaveBeenCalledWith('req-1'));
  });
});

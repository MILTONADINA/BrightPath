import { describe, it, expect, vi } from 'vitest';
import { render, act } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mutate = vi.fn();
vi.mock('@/hooks/useGuardians', () => ({
  useGuardians: () => ({ data: [], isLoading: false, error: null }),
  useCreateGuardian: () => ({ mutate, isPending: false }),
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
}));

let capturedDialogProps: any = null;
vi.mock('@/pages/admin/CreateGuardianDialog', () => ({
  CreateGuardianDialog: (props: any) => {
    capturedDialogProps = props;
    return <div data-testid="CreateGuardianDialog">{props.children || 'CreateGuardianDialog'}</div>;
  }
}));

import GuardianManagement from '@/pages/admin/GuardianManagement';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('GuardianManagement', () => {
  it('shows the empty guardian state and opens the create dialog from Add Guardian', () => {
    mutate.mockClear();
    capturedDialogProps = null;
    const { getByText } = wrap(<GuardianManagement />);
    expect(getByText('No guardians registered')).toBeInTheDocument();
    expect(getByText('0 guardians registered')).toBeInTheDocument();
    expect(capturedDialogProps.open).toBe(false);
    act(() => { getByText('Add Guardian').click(); });
    expect(capturedDialogProps.open).toBe(true);
    expect(capturedDialogProps.guardian).toEqual(expect.objectContaining({ first_name: '', preferred_contact_method: 'sms' }));
    expect(mutate).not.toHaveBeenCalled();
  });

  it('strips blank optional string fields to undefined before mutating (no email: "" 400)', () => {
    mutate.mockClear();
    capturedDialogProps = null;
    wrap(<GuardianManagement />);

    // Simulate the everyday flow: required fields filled, email left blank.
    act(() => {
      capturedDialogProps.onGuardianChange({
        first_name: 'James',
        last_name: 'Kamau',
        phone_primary: '+254712345678',
        email: '',
        phone_secondary: '   ',
        preferred_contact_method: 'sms',
        sms_opt_in: true,
        email_opt_in: true,
      });
    });
    act(() => {
      capturedDialogProps.onSubmit();
    });

    expect(mutate).toHaveBeenCalledTimes(1);
    const payload = mutate.mock.calls[0][0];
    expect(payload.email).toBeUndefined();
    expect(payload.phone_secondary).toBeUndefined();
    expect(payload.first_name).toBe('James');
    expect(payload.phone_primary).toBe('+254712345678');
  });
});

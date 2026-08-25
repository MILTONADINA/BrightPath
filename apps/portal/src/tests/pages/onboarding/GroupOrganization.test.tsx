import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const groupMocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  invoke: vi.fn(),
  navigate: vi.fn(),
  toast: vi.fn(),
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => groupMocks.navigate, useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: groupMocks.toast }) }));

vi.mock('@/lib/auth/supabase-client', () => ({
  supabase: {
    auth: { getSession: groupMocks.getSession },
    functions: { invoke: groupMocks.invoke },
  },
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, sx: _sx, ...props }: any) => <button {...props}>{children}</button>
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input {...props} />
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label {...props}>{children}</label>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, onValueChange: _onValueChange, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ children, ...props }: any) => <div data-testid="selectvalue" {...props}>{children}</div>
}));

import GroupOrganization from '@/pages/onboarding/GroupOrganization';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('GroupOrganization', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<GroupOrganization />);
    expect(container).toBeTruthy();
  });

  it('does not invoke organization provisioning when getSession resolves an error', async () => {
    groupMocks.getSession.mockResolvedValueOnce({
      data: { session: null }, error: new Error('session unavailable'),
    });
    const view = wrap(<GroupOrganization />);
    fireEvent.change(view.getByLabelText(/Organization name/i), {
      target: { value: 'Education Group' },
    });
    fireEvent.change(view.getByLabelText(/Billing email/i), {
      target: { value: 'billing@example.test' },
    });
    fireEvent.click(view.getByText('Continue to Add Schools'));

    await waitFor(() => expect(groupMocks.toast).toHaveBeenCalledWith(expect.objectContaining({
      title: 'Setup Failed', variant: 'destructive',
    })));
    expect(groupMocks.invoke).not.toHaveBeenCalled();
  });
});

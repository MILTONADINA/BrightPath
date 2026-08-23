import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const { mockToast, fetchOwnerOrganization, updateOwnerOrganization } = vi.hoisted(() => ({
  mockToast: { success: vi.fn(), error: vi.fn() },
  fetchOwnerOrganization: vi.fn(),
  updateOwnerOrganization: vi.fn(),
}));
vi.mock('sonner', () => ({ toast: mockToast }));
vi.mock('@/lib/api/owner', () => ({
  fetchOwnerOrganization,
  updateOwnerOrganization,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => (
    <button data-testid="button" onClick={onClick} disabled={disabled} {...props}>{children}</button>
  )
}));
vi.mock('@/components/shared/ErrorState', () => ({ ErrorState: ({ error }: any) => <div data-testid="errorstate">{error.message}</div> }));

import OrganizationSettings from '@/pages/owner/OrganizationSettings';

const newClient = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={newClient()}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const org = {
  id: 'org-1',
  tenant_id: 't1',
  name: 'Bright Academy',
  code: 'REG-9',
  email: 'hi@bright.test',
  phone: '0700',
  website: 'https://bright.test',
  address: '1 Road',
  city: 'Nairobi',
  postal_code: '00100',
  principal_name: 'Jane',
  established_year: 2005,
  created_at: '',
  updated_at: '',
};

describe('OrganizationSettings', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fetchOwnerOrganization.mockResolvedValue(org);
    updateOwnerOrganization.mockResolvedValue(org);
  });

  it('hydrates the form from the loaded organization', async () => {
    wrap(<OrganizationSettings />);
    expect(await screen.findByDisplayValue('Bright Academy')).toBeTruthy();
    expect(screen.getByDisplayValue('hi@bright.test')).toBeTruthy();
  });

  it('saves edited fields via updateOwnerOrganization', async () => {
    wrap(<OrganizationSettings />);
    await screen.findByDisplayValue('Bright Academy');

    fireEvent.click(screen.getByTestId('button'));

    await waitFor(() =>
      expect(updateOwnerOrganization).toHaveBeenCalledWith(
        'org-1',
        expect.objectContaining({ name: 'Bright Academy', established_year: 2005 }),
      ),
    );
    await waitFor(() => expect(mockToast.success).toHaveBeenCalled());
  });

  it('surfaces an organization outage instead of a blank saveable form', async () => {
    fetchOwnerOrganization.mockRejectedValueOnce(new Error('organization offline'));
    wrap(<OrganizationSettings />);
    expect(await screen.findByTestId('errorstate')).toHaveTextContent('organization offline');
    expect(screen.queryByText('Organization Profile')).not.toBeInTheDocument();
  });
});

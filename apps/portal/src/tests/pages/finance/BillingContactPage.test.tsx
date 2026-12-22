import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const toastError = vi.fn();
vi.mock('sonner', () => ({ toast: { error: (...a: any[]) => toastError(...a), success: vi.fn() } }));

const hookState: any = { contact: null, isLoading: true, error: null, upsertContact: { mutate: vi.fn(), isPending: false } };
vi.mock('@/hooks/useOrganizationBillingContact', () => ({
  useOrganizationBillingContact: () => hookState
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => <input data-testid="input" {...props}>{children}</input>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

import BillingContactPage from '@/pages/finance/BillingContactPage';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('BillingContactPage', () => {
  beforeEach(() => {
    toastError.mockClear();
    hookState.upsertContact = { mutate: vi.fn(), isPending: false };
  });

  it('while the contact loads shows only a progress indicator, no form and no Save', () => {
    hookState.contact = null;
    hookState.isLoading = true;
    const { getByRole, queryByText, queryByTestId } = wrap(<BillingContactPage />);
    expect(getByRole('progressbar')).toBeInTheDocument();
    expect(queryByText(/save/i)).toBeNull();
    expect(queryByTestId('errorstate')).toBeNull();
    expect(hookState.upsertContact.mutate).not.toHaveBeenCalled();
  });

  it('when the contact read fails shows the load-failure state instead of an empty form', () => {
    hookState.contact = null;
    hookState.isLoading = false;
    hookState.error = new Error('offline');
    const { getByTestId, queryByText } = wrap(<BillingContactPage />);
    expect(getByTestId('errorstate')).toHaveAttribute('title', 'Failed to load');
    expect(queryByText(/save/i)).toBeNull();
    hookState.error = null;
  });

  it('does not render a dead Finance Email field that is dropped on save', () => {
    // The backend BillingContactDto is name/email/phone only; a finance_email
    // input would be silently discarded by the hook + ValidationPipe whitelist.
    hookState.contact = { name: 'Jane', email: 'billing@school.com', phone: '+254700000000' };
    hookState.isLoading = false;
    const { container, queryByText } = wrap(<BillingContactPage />);
    expect(container.querySelector('#finance_email')).toBeNull();
    expect(queryByText('Finance Email')).toBeNull();
    // The persisted fields remain present.
    expect(container.querySelector('#billing_email')).not.toBeNull();
    expect(container.querySelector('#billing_phone')).not.toBeNull();
    expect(container.querySelector('#billing_contact_name')).not.toBeNull();
  });

  it('populates the form inputs from the loaded billing contact', async () => {
    hookState.contact = { id: 'org1', name: 'Jane', email: 'billing@school.com', phone: '+254700000000' };
    hookState.isLoading = false;
    const { container } = wrap(<BillingContactPage />);
    await waitFor(() => {
      expect((container.querySelector('#billing_contact_name') as HTMLInputElement).value).toBe('Jane');
    });
    expect((container.querySelector('#billing_email') as HTMLInputElement).value).toBe('billing@school.com');
    expect((container.querySelector('#billing_phone') as HTMLInputElement).value).toBe('+254700000000');
  });

  it('blocks Save and warns when required fields are blank (no PII overwrite)', async () => {
    const mutate = vi.fn();
    hookState.contact = { id: 'org1', name: 'Jane', email: 'billing@school.com', phone: '+254700000000' };
    hookState.isLoading = false;
    hookState.upsertContact = { mutate, isPending: false };
    const { container, getByTestId } = wrap(<BillingContactPage />);
    await waitFor(() => {
      expect((container.querySelector('#billing_contact_name') as HTMLInputElement).value).toBe('Jane');
    });
    // Clear required fields, then attempt to save.
    fireEvent.change(container.querySelector('#billing_contact_name') as HTMLInputElement, { target: { value: '' } });
    fireEvent.change(container.querySelector('#billing_email') as HTMLInputElement, { target: { value: '' } });
    fireEvent.click(getByTestId('button'));
    expect(mutate).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalled();
  });

  it('saves when required fields are present', async () => {
    const mutate = vi.fn();
    hookState.contact = { id: 'org1', name: 'Jane', email: 'billing@school.com', phone: '+254700000000' };
    hookState.isLoading = false;
    hookState.upsertContact = { mutate, isPending: false };
    const { container, getByTestId } = wrap(<BillingContactPage />);
    await waitFor(() => {
      expect((container.querySelector('#billing_contact_name') as HTMLInputElement).value).toBe('Jane');
    });
    fireEvent.click(getByTestId('button'));
    expect(mutate).toHaveBeenCalledWith({
      billing_email: 'billing@school.com',
      billing_phone: '+254700000000',
      billing_contact_name: 'Jane',
    });
  });
});

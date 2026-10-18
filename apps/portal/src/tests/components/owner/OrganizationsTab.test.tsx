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

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPatch = vi.fn();
vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: (...a: unknown[]) => mockGet(...a),
    post: (...a: unknown[]) => mockPost(...a),
    patch: (...a: unknown[]) => mockPatch(...a),
  }
}));

const mockToast = vi.fn();
vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: mockToast }) }));

vi.mock('@/lib/config', () => ({
  getConfig: () => ({ locale: { phonePlaceholder: '+254...' } })
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, sx, variant, size, ...props }: any) => (
    <button data-testid="button" onClick={onClick} {...props}>{children}</button>
  )
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, sx, ...props }: any) => <input data-testid="input" {...props} />
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label data-testid="label" {...props}>{children}</label>
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children }: any) => <div data-testid="dialog">{children}</div>,
  DialogTrigger: ({ children }: any) => <div data-testid="dialogtrigger">{children}</div>,
  DialogContent: ({ children }: any) => <div data-testid="dialogcontent">{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <div>{children}</div>,
  DialogDescription: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children }: any) => <table>{children}</table>,
  TableBody: ({ children }: any) => <tbody>{children}</tbody>,
  TableCell: ({ children }: any) => <td>{children}</td>,
  TableHead: ({ children }: any) => <th>{children}</th>,
  TableHeader: ({ children }: any) => <thead>{children}</thead>,
  TableRow: ({ children }: any) => <tr>{children}</tr>,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

import { OrganizationsTab } from '@/components/owner/OrganizationsTab';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const lastCreateBtn = (container: HTMLElement) => {
  const btns = container.querySelectorAll('[data-testid="button"]');
  return btns[btns.length - 1] as HTMLButtonElement;
};

describe('OrganizationsTab', () => {
  beforeEach(() => {
    // Reset cached rows to [] each test — the shared client otherwise bleeds
    // cached org rows across tests (changing which buttons render) while still
    // keeping isLoading false so the create form mounts immediately.
    qc.setQueryData(['owner-customer-organizations'], []);
    mockGet.mockReset();
    mockPost.mockReset();
    mockPatch.mockReset();
    mockToast.mockReset();
    mockGet.mockResolvedValue({ data: [] });
    mockPost.mockResolvedValue({ data: {} });
    mockPatch.mockResolvedValue({ data: {} });
  });

  it('renders OrganizationsTab and reads the same table create writes to', async () => {
    const { container } = wrap(<OrganizationsTab />);
    // The list MUST read owner_customer_organizations (where create POSTs), not
    // the unrelated school-grouping `organizations` table.
    await waitFor(() =>
      expect(mockGet).toHaveBeenCalledWith('/owner/customer-organizations'),
    );
    expect(container).toBeTruthy();
  });

  it('shows a newly created org after the post-create refetch (same table)', async () => {
    const created = {
      id: 'org-new',
      name: 'Fresh Org',
      billing_contact_email: 'b@fresh.com',
      billing_contact_phone: '+254700000000',
      currency: 'KES',
      is_active: true,
      created_at: new Date().toISOString(),
    };
    // First GET: empty. After create + refetch: list contains the new row.
    mockGet
      .mockResolvedValueOnce({ data: [] })
      .mockResolvedValue({ data: [created] });
    mockPost.mockResolvedValue({ data: created });

    const { container } = wrap(<OrganizationsTab />);
    await waitFor(() => expect(mockGet).toHaveBeenCalledTimes(1));

    fireEvent.change(container.querySelector('#org-name')!, {
      target: { value: 'Fresh Org' },
    });
    fireEvent.click(lastCreateBtn(container));

    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    // refetch re-reads the SAME endpoint the create wrote behind.
    await waitFor(() => expect(mockGet).toHaveBeenCalledTimes(2));
    await waitFor(() =>
      expect(container.textContent).toContain('Fresh Org'),
    );
    // every refetch call hits the customer-organizations endpoint
    expect(
      mockGet.mock.calls.every((c) => c[0] === '/owner/customer-organizations'),
    ).toBe(true);
  });

  it('omits blank optional fields from the create body (no empty-string email/phone)', async () => {
    const { container } = wrap(<OrganizationsTab />);
    await waitFor(() => expect(mockGet).toHaveBeenCalled());

    fireEvent.change(container.querySelector('#org-name')!, { target: { value: '  Green Valley  ' } });
    // email/phone left blank; currency stays default "KES"
    fireEvent.click(lastCreateBtn(container));

    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    expect(mockPost).toHaveBeenCalledWith('/organizations', { name: 'Green Valley', currency: 'KES' });
    const body = mockPost.mock.calls[0][1];
    expect('billing_contact_email' in body).toBe(false);
    expect('billing_contact_phone' in body).toBe(false);
  });

  it('includes trimmed email/phone and 3-char uppercase currency when provided', async () => {
    const { container } = wrap(<OrganizationsTab />);
    await waitFor(() => expect(mockGet).toHaveBeenCalled());

    fireEvent.change(container.querySelector('#org-name')!, { target: { value: 'Acme' } });
    fireEvent.change(container.querySelector('#org-email')!, { target: { value: ' billing@acme.com ' } });
    fireEvent.change(container.querySelector('#org-phone')!, { target: { value: ' +254700000000 ' } });
    fireEvent.change(container.querySelector('#org-currency')!, { target: { value: 'usd' } });
    fireEvent.click(lastCreateBtn(container));

    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    expect(mockPost).toHaveBeenCalledWith('/organizations', {
      name: 'Acme',
      billing_contact_email: 'billing@acme.com',
      billing_contact_phone: '+254700000000',
      currency: 'USD',
    });
  });

  it('opens an edit dialog pre-filled and PATCHes /organizations/:id on save', async () => {
    const existing = {
      id: 'org-42',
      name: 'Old Name',
      billing_contact_email: 'old@org.com',
      billing_contact_phone: '+254700111222',
      currency: 'KES',
      is_active: true,
      created_at: new Date().toISOString(),
    };
    mockGet.mockResolvedValue({ data: [existing] });

    const { container, getByLabelText } = wrap(<OrganizationsTab />);
    await waitFor(() => expect(container.textContent).toContain('Old Name'));

    // The Edit button is wired (not a dead no-op): clicking it opens the dialog.
    fireEvent.click(getByLabelText('Edit organization Old Name'));

    const nameInput = container.querySelector('#edit-org-name') as HTMLInputElement;
    expect(nameInput).toBeTruthy();
    // Pre-filled from the row being edited.
    expect(nameInput.value).toBe('Old Name');

    fireEvent.change(nameInput, { target: { value: 'New Name' } });
    const saveBtn = Array.from(
      container.querySelectorAll('[data-testid="button"]'),
    ).find((b) => b.textContent === 'Save Changes') as HTMLButtonElement;
    fireEvent.click(saveBtn);

    await waitFor(() => expect(mockPatch).toHaveBeenCalledTimes(1));
    expect(mockPatch).toHaveBeenCalledWith('/organizations/org-42', {
      name: 'New Name',
      billing_contact_email: 'old@org.com',
      billing_contact_phone: '+254700111222',
      currency: 'KES',
    });
    expect(mockToast).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Organization updated' }),
    );
  });

  it('blocks submit and does not POST when name is blank', async () => {
    const { container } = wrap(<OrganizationsTab />);
    await waitFor(() => expect(mockGet).toHaveBeenCalled());

    fireEvent.change(container.querySelector('#org-name')!, { target: { value: '   ' } });
    fireEvent.click(lastCreateBtn(container));

    expect(mockPost).not.toHaveBeenCalled();
    expect(mockToast).toHaveBeenCalledWith(
      expect.objectContaining({ variant: 'destructive' }),
    );
  });
});

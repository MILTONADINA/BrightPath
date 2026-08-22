import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

// CreateInvoiceDialog wires the MUTATION hook useCreateInvoice (mutate/isPending),
// not the useInvoices query hook. The flag is read per-render so we can flip it.
let mockIsCreating = false;
const mockCreateInvoice = vi.fn();
vi.mock('@/hooks/useFees', () => ({
  useCreateInvoice: () => ({ mutate: mockCreateInvoice, mutateAsync: mockCreateInvoice, isPending: mockIsCreating })
}));

vi.mock('@/lib/api/financial', () => ({
  fetchStudentsListBasic: vi.fn(),
  fetchAcademicYears: vi.fn()
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => <div data-testid="input" {...props}>{children}</div>
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ children, ...props }: any) => <div data-testid="textarea" {...props}>{children}</div>
}));

vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Pacific/Kiritimati' }, isLoading: false }),
}));

import CreateInvoiceDialog from '@/components/finance/CreateInvoiceDialog';
import { tenantInvoiceIssueDate } from '@/components/finance/invoice-issue-date';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('CreateInvoiceDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockIsCreating = false;
  });

  it('renders without crashing', () => {
    const { container } = wrap(<CreateInvoiceDialog />);
    expect(container).toBeTruthy();
  });

  it('opens the dialog and shows the idle Create Invoice submit label', () => {
    wrap(<CreateInvoiceDialog />);
    // Click the trigger Button (mocked as a div carrying the onClick) to open
    // the MUI dialog, which mounts the submit button.
    fireEvent.click(screen.getByText('Create Invoice'));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Create Invoice')).toBeInTheDocument();
  });

  it('shows the pending label when the create mutation is in flight', () => {
    mockIsCreating = true;
    wrap(<CreateInvoiceDialog />);
    fireEvent.click(screen.getByText('Create Invoice'));
    expect(screen.getByText('Creating...')).toBeInTheDocument();
  });

  it('derives invoices.issue_date from the tenant calendar (INV-TIME-001)', () => {
    expect(tenantInvoiceIssueDate(
      'Pacific/Kiritimati',
      new Date('2026-08-21T12:30:00.000Z'),
    )).toBe('2026-08-22');
  });
});

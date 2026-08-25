import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() } }));

const ownerApi = vi.hoisted(() => ({
  fetchActivePlanInstances: vi.fn(),
  generatePlanInvoice: vi.fn(),
}));

vi.mock('@/lib/api/owner', () => ownerApi);

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialogcontent" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialogheader" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialogtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label data-testid="label" {...props}>{children}</label>,
}));

vi.mock('@/components/ui/checkbox', () => ({
  Checkbox: ({ ...props }: any) => <input type="checkbox" data-testid="checkbox" {...props} />,
}));

vi.mock('@/components/ui/scroll-area', () => ({
  ScrollArea: ({ children, ...props }: any) => <div data-testid="scrollarea" {...props}>{children}</div>,
}));

import { BulkInvoiceGenerationDialog } from '@/components/owner/billing/BulkInvoiceGenerationDialog';

const originalTimezone = process.env.TZ;

const wrap = (ui: React.ReactElement) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
  );
};

describe('BulkInvoiceGenerationDialog', () => {
  beforeEach(() => {
    ownerApi.fetchActivePlanInstances.mockReset().mockResolvedValue([]);
    ownerApi.generatePlanInvoice.mockReset().mockResolvedValue({ id: 'inv-new' });
  });

  afterEach(() => {
    vi.useRealTimers();
    process.env.TZ = originalTimezone;
  });

  it('does not render when open is false', () => {
    const { queryByTestId } = wrap(
      <BulkInvoiceGenerationDialog open={false} onOpenChange={vi.fn()} />
    );
    expect(queryByTestId('dialog')).toBeNull();
  });

  it('renders dialog when open is true', () => {
    const { getByTestId } = wrap(
      <BulkInvoiceGenerationDialog open={true} onOpenChange={vi.fn()} />
    );
    expect(getByTestId('dialog')).toBeTruthy();
  });

  it('displays Bulk Invoice Generation title when open', () => {
    const { getByText } = wrap(
      <BulkInvoiceGenerationDialog open={true} onOpenChange={vi.fn()} />
    );
    expect(getByText('Bulk Invoice Generation')).toBeTruthy();
  });

  it('shows selected count of 0 by default', () => {
    const { getByText } = wrap(
      <BulkInvoiceGenerationDialog open={true} onOpenChange={vi.fn()} />
    );
    expect(getByText('0 selected')).toBeTruthy();
  });

  it('shows generate invoices button', () => {
    const { getByText } = wrap(
      <BulkInvoiceGenerationDialog open={true} onOpenChange={vi.fn()} />
    );
    expect(getByText('Generate 0 Invoices')).toBeTruthy();
  });

  it('shows cancel button', () => {
    const { getByText } = wrap(
      <BulkInvoiceGenerationDialog open={true} onOpenChange={vi.fn()} />
    );
    expect(getByText('Cancel')).toBeTruthy();
  });

  it('calls onOpenChange when cancel is clicked', () => {
    const onOpenChange = vi.fn();
    const { getByText } = wrap(
      <BulkInvoiceGenerationDialog open={true} onOpenChange={onOpenChange} />
    );
    getByText('Cancel').click();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('shows select all or deselect all button', () => {
    const { container } = wrap(
      <BulkInvoiceGenerationDialog open={true} onOpenChange={vi.fn()} />
    );
    // When no plan instances loaded, both 0 === 0 so it shows "Deselect All"
    expect(container.textContent).toMatch(/Select All|Deselect All/);
  });

  it('shows billing period label', () => {
    const { getByText } = wrap(
      <BulkInvoiceGenerationDialog open={true} onOpenChange={vi.fn()} />
    );
    expect(getByText('Billing Period')).toBeTruthy();
  });

  it('renders billing-period @db.Date labels without the viewer timezone', () => {
    process.env.TZ = 'Atlantic/Cape_Verde';
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-08-15T12:00:00.000Z'));

    const { getByText } = wrap(
      <BulkInvoiceGenerationDialog open={true} onOpenChange={vi.fn()} />
    );

    // INV-TIME-001: parsing 2026-08-01 as an instant in UTC-1 rendered Jul 31.
    expect(getByText('08/01/2026 - 08/31/2026')).toBeTruthy();
  });

  it('submits local calendar-month boundaries without UTC backdating', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-08-10T00:30:00+03:00'));
    ownerApi.fetchActivePlanInstances.mockResolvedValueOnce([
      {
        id: 'pi-local-date', tenant_id: 'tenant-1', billing_cycle: 'monthly',
        tenant: { id: 'tenant-1', name: 'Nairobi Academy' },
        plan_definition: { id: 'pd-1', name: 'Growth', monthly_price: '100', yearly_price: '1000' },
      },
    ]);

    const { findByText, findByRole, getByRole } = wrap(
      <BulkInvoiceGenerationDialog open={true} onOpenChange={vi.fn()} />
    );
    await findByText('Nairobi Academy');
    fireEvent.click(getByRole('button', { name: /Nairobi Academy/ }));
    const generateButton = await findByRole('button', { name: 'Generate 1 Invoices' });
    expect(generateButton).toBeTruthy();
    fireEvent.click(generateButton);

    await vi.waitFor(() => expect(ownerApi.generatePlanInvoice).toHaveBeenCalledWith({
      planInstanceId: 'pi-local-date',
      billingPeriodStart: '2026-08-01',
      billingPeriodEnd: '2026-08-31',
    }));
  });

  it('renders the canonical tenant, plan, cadence, currency, and price fields', async () => {
    ownerApi.fetchActivePlanInstances.mockResolvedValueOnce([
      {
        id: 'pi-1',
        tenant_id: 'tenant-1',
        plan_definition_id: 'pd-1',
        status: 'active',
        started_at: '2026-07-01T00:00:00.000Z',
        expires_at: null,
        billing_cycle: 'monthly',
        next_billing_date: '2026-08-01',
        created_at: '2026-07-01T00:00:00.000Z',
        updated_at: '2026-07-01T00:00:00.000Z',
        tenant: { id: 'tenant-1', name: 'Accra Learning Network', currency: 'GHS' },
        plan_definition: {
          id: 'pd-1',
          name: 'Growth',
          monthly_price: '125.50',
          yearly_price: '1250.00',
        },
      },
    ]);

    const { findByText, container } = wrap(
      <BulkInvoiceGenerationDialog open={true} onOpenChange={vi.fn()} />
    );

    expect(await findByText('Accra Learning Network')).toBeTruthy();
    expect(await findByText('Growth - monthly')).toBeTruthy();
    expect(container.textContent).toContain('$125.50');
    expect(container.textContent).not.toContain('GHS');
    expect(container.textContent).not.toContain('KES 0');
    expect(container.textContent).not.toContain('Unknown');
  });

  it('uses canonical cycle aliases and refuses to guess a price for unknown cycles', async () => {
    const definition = {
      id: 'pd-1',
      name: 'Growth',
      monthly_price: '125.50',
      yearly_price: '1250.00',
    };
    ownerApi.fetchActivePlanInstances.mockResolvedValueOnce([
      {
        id: 'pi-year', tenant_id: 'tenant-1', billing_cycle: 'year',
        tenant: { id: 'tenant-1', name: 'Year School' },
        plan_definition: definition,
      },
      {
        id: 'pi-unknown', tenant_id: 'tenant-2', billing_cycle: 'fortnightly',
        tenant: { id: 'tenant-2', name: 'Unknown Cycle School' },
        plan_definition: definition,
      },
    ]);

    const { findByText, container } = wrap(
      <BulkInvoiceGenerationDialog open={true} onOpenChange={vi.fn()} />
    );

    expect(await findByText('Year School')).toBeTruthy();
    expect(await findByText('Unknown Cycle School')).toBeTruthy();
    expect(container.textContent).toContain('$1,250.00');
    expect(container.textContent).toContain('Price unavailable');
    expect(container.textContent).not.toContain('$125.50');
  });
});

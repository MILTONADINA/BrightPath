import { describe, it, expect, vi, afterEach } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/production-logger', () => ({
  prodConsole: {
    log: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
    debug: vi.fn(),
    info: vi.fn(),
  },
}));
const reads = vi.hoisted(() => ({
  error: null as Error | null,
  refetch: vi.fn(),
  currency: 'NGN' as string | undefined,
  rowCurrency: 'NGN' as string | null,
  monthlyBuckets: [{ currency: 'NGN', amount: '812500.00' }],
  unmeasuredMonthlyOrders: 0,
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ retry }: { retry?: () => void }) => (
    <button data-testid="read-error" onClick={retry}>
      Procurement data unavailable
    </button>
  ),
}));

vi.mock('@/hooks/useProcurement', () => ({
  useProcurementStats: () => ({
    ...reads,
    data: {
      pendingRequisitions: 5,
      approvedRequisitions: 12,
      activePOs: 3,
      suppliers: 24,
      creationCurrency: reads.currency,
      monthlySpendByCurrency: reads.monthlyBuckets,
      unmeasuredMonthlyOrders: reads.unmeasuredMonthlyOrders,
      avgApprovalDays: 4.3,
      topCategory: { category: 'ICT', count: 7, percentage: 70 },
      totalRequisitions: 10,
    },
    isLoading: false,
  }),
  useRequisitions: () => ({
    ...reads,
    data: { meta: { total: 1, limit: 20, hasMore: false, nextCursor: null }, data: [
      {
        id: 'req1',
        title: 'Science Lab Reagents',
        category: 'lab_equipment',
        priority: 'normal',
        status: 'pending',
        description: 'Required chemicals for Term 2 experiments.',
        estimated_cost: '45000.00',
        currency: reads.rowCurrency,
        created_at: '2026-04-01T08:00:00Z',
      },
    ] },
    isLoading: false,
  }),
  usePurchaseOrders: () => ({
    ...reads,
    data: [
      {
        id: 'po1',
        po_number: 'PO-2026-001',
        status: 'processing',
        total_amount: '120000.00',
        currency: reads.rowCurrency,
        order_date: '2026-04-02T00:00:00Z',
        expected_delivery: '2026-04-15T00:00:00Z',
        suppliers: { name: 'EduSupply Ltd' },
      },
    ],
  }),
  useSuppliers: () => ({
    ...reads,
    data: [
      {
        id: 's1',
        name: 'EduSupply Ltd',
        category: 'Office Supplies',
        contact_email: 'info@edusupply.co.ke',
        contact_phone: '+254700000000',
        rating: 4.5,
      },
    ],
  }),
  useCreateRequisition: () => ({ mutate: vi.fn(), isPending: false }),
  useUpdateRequisitionStatus: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => (
    <div data-testid="card" {...props}>
      {children}
    </div>
  ),
  CardContent: ({ children, ...props }: any) => (
    <div data-testid="card-content" {...props}>
      {children}
    </div>
  ),
  CardHeader: ({ children, ...props }: any) => (
    <div data-testid="card-header" {...props}>
      {children}
    </div>
  ),
  CardTitle: ({ children, ...props }: any) => (
    <div data-testid="card-title" {...props}>
      {children}
    </div>
  ),
  CardDescription: ({ children, ...props }: any) => (
    <div {...props}>{children}</div>
  ),
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, value, onValueChange }: any) => (
    <div data-testid="tabs" data-value={value}>
      {children}
    </div>
  ),
  TabsList: ({ children }: any) => (
    <div data-testid="tabs-list">{children}</div>
  ),
  TabsTrigger: ({ children, value }: any) => (
    <button data-testid={`tab-${value}`}>{children}</button>
  ),
  TabsContent: ({ children, value }: any) => (
    <div data-testid={`tab-content-${value}`}>{children}</div>
  ),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} {...props}>
      {children}
    </button>
  ),
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => (
    <span data-testid="badge" {...props}>
      {children}
    </span>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ value, onChange, placeholder, type, ...props }: any) => (
    <input
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      type={type}
      {...props}
    />
  ),
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ value, onChange, placeholder, ...props }: any) => (
    <textarea
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      {...props}
    />
  ),
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ value, ...props }: any) => (
    <div data-testid="progress" data-value={value} {...props} />
  ),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) =>
    open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => (
    <div data-testid="dialog-content">{children}</div>
  ),
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <div>{children}</div>,
  DialogDescription: ({ children }: any) => <div>{children}</div>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) => (
    <div data-testid="select">{children}</div>
  ),
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => (
    <div data-value={value}>{children}</div>
  ),
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: () => <span />,
}));

import ProcurementDashboard from '@/pages/support/procurement/Dashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );

afterEach(() => {
  reads.error = null;
  reads.currency = 'NGN';
  reads.rowCurrency = 'NGN';
  reads.monthlyBuckets = [{ currency: 'NGN', amount: '812500.00' }];
  reads.unmeasuredMonthlyOrders = 0;
  reads.refetch.mockClear();
});

describe('ProcurementDashboard', () => {
  it('renders an outage instead of zero analytics and empty procurement records', () => {
    reads.error = new Error('procurement offline');
    const { getByTestId, queryByText } = wrap(<ProcurementDashboard />);
    expect(getByTestId('read-error')).toBeTruthy();
    getByTestId('read-error').click();
    expect(reads.refetch).toHaveBeenCalledTimes(4);
    expect(queryByText('Pending Requisitions')).toBeNull();
    expect(queryByText('No suppliers registered')).toBeNull();
  });

  it('renders without crashing', () => {
    const { container } = wrap(<ProcurementDashboard />);
    expect(container).toBeTruthy();
  });

  it('renders the heading', () => {
    const { getByText } = wrap(<ProcurementDashboard />);
    expect(getByText('Procurement Dashboard')).toBeTruthy();
  });

  it('renders stat card labels', () => {
    const { getByText, getAllByText } = wrap(<ProcurementDashboard />);
    expect(getByText('Pending Requisitions')).toBeTruthy();
    expect(getByText('Approved')).toBeTruthy();
    expect(getByText('Active POs')).toBeTruthy();
    // "Suppliers" appears in stat card and tab trigger
    expect(getAllByText('Suppliers').length).toBeGreaterThan(0);
  });

  it('renders tabs', () => {
    const { getByTestId } = wrap(<ProcurementDashboard />);
    expect(getByTestId('tab-requisitions')).toBeTruthy();
    expect(getByTestId('tab-orders')).toBeTruthy();
    expect(getByTestId('tab-suppliers')).toBeTruthy();
    expect(getByTestId('tab-analytics')).toBeTruthy();
  });

  it('renders requisition data', () => {
    const { getByText } = wrap(<ProcurementDashboard />);
    expect(getByText('Science Lab Reagents')).toBeTruthy();
  });

  it('renders purchase order data', () => {
    const { getByText } = wrap(<ProcurementDashboard />);
    expect(getByText('PO-2026-001')).toBeTruthy();
  });

  it('renders supplier data', () => {
    const { getAllByText } = wrap(<ProcurementDashboard />);
    // EduSupply Ltd appears in PO supplier name and suppliers tab
    expect(getAllByText('EduSupply Ltd').length).toBeGreaterThan(0);
  });

  it('renders New Requisition button', () => {
    const { getByText } = wrap(<ProcurementDashboard />);
    expect(getByText('New Requisition')).toBeTruthy();
  });

  it('labels exact requisition input with the loaded tenant currency', () => {
    const { getByRole, getByText } = wrap(<ProcurementDashboard />);
    fireEvent.click(getByRole('button', { name: 'New Requisition' }));
    expect(getByText('Estimated Cost (NGN)')).toBeTruthy();
  });

  it('renders Reports button', () => {
    const { getByText } = wrap(<ProcurementDashboard />);
    expect(getByText('Reports')).toBeTruthy();
  });

  it('renders analytics content', () => {
    const { getByText } = wrap(<ProcurementDashboard />);
    expect(getByText('Monthly Spending')).toBeTruthy();
  });

  it('fails closed for creation without relabelling stored rows when the tenant setting is absent', () => {
    reads.currency = undefined;
    const { container, getByRole } = wrap(<ProcurementDashboard />);
    expect(container.textContent).toContain('₦ 45,000');
    expect(container.textContent).not.toContain('KSh');
    expect(
      (getByRole('button', { name: 'New Requisition' }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
  });

  // This tab used to render four literals typed into the JSX — KSh 2,450,000
  // monthly spend, a 72%-of-quarterly-budget bar, "3.2 days", "Office Supplies
  // — 32% of total purchases" and KSh 156,000 "Savings Achieved". No request
  // was made and no row was read, so every school saw the same invented spend.
  describe('REGRESSION: analytics come from the tenant, not from the JSX', () => {
    it('renders the real monthly spend in the tenant currency', () => {
      const { getByTestId } = wrap(<ProcurementDashboard />);
      expect(getByTestId('monthly-spend').textContent).toBe('₦ 812,500');
    });

    it('does not relabel a legacy row from the current tenant setting', () => {
      reads.rowCurrency = null;
      const { container } = wrap(<ProcurementDashboard />);
      expect(container.textContent?.match(/Currency unavailable/g)?.length).toBe(
        2,
      );
      expect(container.textContent).not.toContain('₦ 45,000');
      expect(container.textContent).not.toContain('₦ 120,000');
    });

    it('renders mixed monthly currencies and huge cents exactly', () => {
      reads.monthlyBuckets = [
        { currency: 'USD', amount: '90071992547409.91' },
        { currency: 'NGN', amount: '10.00' },
      ];
      const { getByTestId } = wrap(<ProcurementDashboard />);
      expect(getByTestId('monthly-spend').textContent).toBe(
        '$ 90,071,992,547,409.91 + ₦ 10',
      );
    });

    it('admits excluded legacy orders instead of assigning them a unit', () => {
      reads.unmeasuredMonthlyOrders = 3;
      const { container } = wrap(<ProcurementDashboard />);
      expect(container.textContent).toContain(
        '3 legacy order(s) unmeasured because currency is unavailable',
      );
    });

    it('renders the measured approval lead time', () => {
      const { getByTestId } = wrap(<ProcurementDashboard />);
      expect(getByTestId('avg-approval').textContent).toBe('4.3 days');
    });

    it('renders the real top category and its real share', () => {
      const { getByTestId, getByText } = wrap(<ProcurementDashboard />);
      expect(getByTestId('top-category').textContent).toBe('ICT');
      expect(getByText('70% of 10 requisitions')).toBeTruthy();
    });

    it('contains none of the fabricated figures', () => {
      const { container } = wrap(<ProcurementDashboard />);
      const text = container.textContent ?? '';
      expect(text).not.toContain('2,450,000');
      expect(text).not.toContain('156,000');
      expect(text).not.toContain('3.2 days');
      expect(text).not.toContain('quarterly budget');
      expect(text).not.toContain('Savings Achieved');
      expect(text).not.toContain('32% of total purchases');
    });
  });
});

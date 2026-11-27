import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'owner' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

vi.mock('lucide-react', async (importOriginal) => {
  const mod = await importOriginal() as Record<string, unknown>;
  const mocked: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(mod)) {
    mocked[key] = typeof val === 'function' && /^[A-Z]/.test(key)
      ? (props: any) => <svg data-testid={`icon-${key}`} {...props} />
      : val;
  }
  return mocked;
});

vi.mock('@/lib/api/owner', () => ({
  fetchLatestUsageSnapshot: vi.fn().mockResolvedValue({ student_count: 50, storage_gb: 5 }),
  generateOverageInvoice: vi.fn().mockResolvedValue({ id: 'inv-overage' }),
}));

vi.mock('@/lib/api/settings', () => ({
  fetchActivePlanInstance: vi.fn().mockResolvedValue({
    id: 'plan1',
    template_snapshot: {
      parameters: { max_students: 100, max_storage_gb: 10, student_limit: 100, storage_gb: 10 },
    },
  }),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...p }: any) => <div data-testid="card" {...p}>{children}</div>,
  CardContent: ({ children, ...p }: any) => <div data-testid="card-content" {...p}>{children}</div>,
  CardHeader: ({ children, ...p }: any) => <div data-testid="card-header" {...p}>{children}</div>,
  CardTitle: ({ children, ...p }: any) => <div data-testid="card-title" {...p}>{children}</div>,
  CardDescription: ({ children, ...p }: any) => <div data-testid="card-description" {...p}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...p }: any) => (
    <button data-testid="button" onClick={onClick} disabled={disabled} {...p}>{children}</button>
  ),
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant, ...p }: any) => <span data-testid="badge" data-variant={variant} {...p}>{children}</span>,
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...p }: any) => <div data-testid="alert" {...p}>{children}</div>,
  AlertDescription: ({ children }: any) => <div data-testid="alert-description">{children}</div>,
}));

import { UsageOverageManager } from '@/components/owner/billing/UsageOverageManager';
import { fetchLatestUsageSnapshot, generateOverageInvoice } from '@/lib/api/owner';
import { fetchActivePlanInstance } from '@/lib/api/settings';

type ActivePlan = NonNullable<Awaited<ReturnType<typeof fetchActivePlanInstance>>>;

/** Only id and template_snapshot drive overage maths; the rest is inert. */
const planInstance = (fields: Pick<ActivePlan, 'id' | 'template_snapshot'>): ActivePlan => ({
  tenant_id: 't1',
  status: 'active',
  cadence: 'monthly',
  monthly_price: '0.00',
  start_date: '2026-01-01',
  ...fields,
});

const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => (
  <QueryClientProvider client={makeQC()}>
    <MemoryRouter>{ui}</MemoryRouter>
  </QueryClientProvider>
);

describe('UsageOverageManager', () => {
  const usageMock = vi.mocked(fetchLatestUsageSnapshot);
  const planMock = vi.mocked(fetchActivePlanInstance);
  const invoiceMock = vi.mocked(generateOverageInvoice);

  beforeEach(() => {
    vi.clearAllMocks();
    usageMock.mockResolvedValue({ student_count: 50, storage_gb: 5 });
    planMock.mockResolvedValue(planInstance({
      id: 'plan1',
      template_snapshot: { parameters: { max_students: 100, max_storage_gb: 10 } },
    }));
    invoiceMock.mockResolvedValue({ id: 'inv-overage' } as never);
  });

  it('blocks invoice generation while the authoritative plan is still loading', async () => {
    usageMock.mockResolvedValue({ student_count: 173, storage_gb: 24 });
    planMock.mockReturnValue(new Promise(() => {}));

    render(wrap(<UsageOverageManager />));

    expect(await screen.findByText(/Loading verified usage and plan limits/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Generate Overage Invoice/i })).toBeDisabled();
    expect(screen.queryByText('173 / 100 allowed')).toBeNull();
    expect(screen.queryByText(/Usage within plan limits/i)).toBeNull();
    expect(invoiceMock).not.toHaveBeenCalled();
  });

  it('shows a retryable error and blocks billing when the plan lookup fails', async () => {
    usageMock.mockResolvedValue({ student_count: 173, storage_gb: 24 });
    planMock.mockRejectedValue(new Error('plan service unavailable'));

    render(wrap(<UsageOverageManager />));

    expect(await screen.findByText('Billing data unavailable')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Retry billing data/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Generate Overage Invoice/i })).toBeDisabled();
    expect(screen.queryByText('173 / 100 allowed')).toBeNull();
    expect(screen.queryByText('$ 4,850')).toBeNull();
    expect(invoiceMock).not.toHaveBeenCalled();
  });

  it('does not turn a rejected usage snapshot into a false all-clear', async () => {
    usageMock.mockRejectedValue(new Error('usage service unavailable'));

    render(wrap(<UsageOverageManager />));

    expect(await screen.findByText('Billing data unavailable')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Generate Overage Invoice/i })).toBeDisabled();
    expect(screen.queryByText(/Usage within plan limits/i)).toBeNull();
    expect(screen.queryByText('0 / 100 allowed')).toBeNull();
    expect(invoiceMock).not.toHaveBeenCalled();
  });

  it('preserves a verified genuine-zero snapshot as a real all-clear', async () => {
    usageMock.mockResolvedValue({ student_count: 0, storage_gb: 0 });
    planMock.mockResolvedValue(planInstance({
      id: 'zero-plan',
      template_snapshot: { parameters: { max_students: 73, max_storage_gb: 19 } },
    }));

    render(wrap(<UsageOverageManager />));

    expect(await screen.findByText('0 / 73 allowed')).toBeTruthy();
    expect(screen.getByText('0.0 GB / 19 GB allowed')).toBeTruthy();
    expect(screen.getByText(/Usage within plan limits/i)).toBeTruthy();
    expect(screen.queryByText('Billing data unavailable')).toBeNull();
    expect(screen.queryByRole('button', { name: /Generate Overage Invoice/i })).toBeNull();
  });

  it('preserves default limits for a successfully loaded legacy plan snapshot', async () => {
    usageMock.mockResolvedValue({ student_count: 0, storage_gb: 0 });
    planMock.mockResolvedValue(({
      id: 'legacy-plan', template_snapshot: {},
    }) as Awaited<ReturnType<typeof fetchActivePlanInstance>>);

    render(wrap(<UsageOverageManager />));

    expect(await screen.findByText('0 / 100 allowed')).toBeTruthy();
    expect(screen.getByText('0.0 GB / 10 GB allowed')).toBeTruthy();
    expect(screen.getByText(/Usage within plan limits/i)).toBeTruthy();
  });

  describe('overage billing (money invariant)', () => {
    // Usage exceeds the plan limits (max_students 100, max_storage_gb 10):
    // 130 students -> 30 over; 12.5 GB -> 2.5 over.
    const setOverageScenario = () => {
      usageMock.mockResolvedValue({
        student_count: 130,
        storage_gb: 12.5,
      });
      planMock.mockResolvedValue(planInstance({
        id: 'plan1',
        template_snapshot: {
          // Canonical persisted keys. Decoy legacy keys must be ignored.
          parameters: {
            max_students: 100,
            max_storage_gb: 10,
            student_limit: 9999,
            storage_gb: 9999,
          },
        },
      }));
    };

    it('the displayed total equals the sum of generateOverageInvoice item amounts', async () => {
      setOverageScenario();
      render(wrap(<UsageOverageManager />));

      // 30 students * 50 = 1,500 ; 2.5 GB * 100 = 250 ; total = 1,750
      const totalLabel = await screen.findByText('Total Overage Charges');
      expect(totalLabel).toBeTruthy();
      expect(await screen.findByText('$ 1,750')).toBeTruthy();

      fireEvent.click(screen.getByText(/Generate Overage Invoice/i));

      await waitFor(() => {
        expect(invoiceMock).toHaveBeenCalled();
      });

      const call = invoiceMock.mock.calls[0][0];
      expect(call.items.length).toBeGreaterThan(0);

      // OverageInvoiceItemDto guards unit_price/amount with @IsExactMoney: the
      // backend rejects a JSON number outright, so every money field on this
      // wire must be an exact decimal string in the backend's own grammar.
      const EXACT_MONEY = /^(?:0|[1-9]\d*)(?:\.\d{1,2})?$/;
      // Sum in integer cents so the invariant never relies on float addition.
      const cents = (value: string): number => {
        expect(typeof value).toBe('string');
        expect(value).toMatch(EXACT_MONEY);
        const [whole, fraction = ''] = value.split('.');
        return Number(whole) * 100 + Number(fraction.padEnd(2, '0') || '0');
      };
      const sumOfAmounts = call.items.reduce(
        (s: number, it: { amount: string }) => s + cents(it.amount),
        0,
      );
      // The exact money invariant: invoice total == displayed total (USD 1,750).
      expect(sumOfAmounts).toBe(175000);

      // Each line's amount must equal quantity * unit_price (self-consistent).
      for (const item of call.items) {
        expect(cents(item.amount)).toBeCloseTo(item.quantity * cents(item.unit_price), 5);
      }

      // Canonical subscription-ledger unit prices (USD 50 / student, USD 100 / GB).
      const studentLine = call.items.find((it: { description: string }) =>
        /Student Overage/.test(it.description),
      );
      const storageLine = call.items.find((it: { description: string }) =>
        /Storage Overage/.test(it.description),
      );
      expect(studentLine).toMatchObject({ quantity: 30, unit_price: '50.00', amount: '1500.00' });
      expect(storageLine).toMatchObject({ quantity: 2.5, unit_price: '100.00', amount: '250.00' });
    });
  });
});

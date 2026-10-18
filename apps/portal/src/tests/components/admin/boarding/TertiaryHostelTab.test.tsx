import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('lucide-react', async (importOriginal) => {
  const mod = await importOriginal() as Record<string, unknown>;
  const mocked: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(mod)) {
    if (typeof val === 'function' && /^[A-Z]/.test(key)) {
      mocked[key] = (props: any) => <svg data-testid={'icon-' + key.toLowerCase()} {...props} />;
    } else {
      mocked[key] = val;
    }
  }
  return mocked;
});

/**
 * Every hook used to be stubbed with `data: []`, so NO row was ever rendered
 * and the table body — where `bill.amount.toLocaleString()` threw on a name the
 * endpoint has never sent — was unreachable from this suite. The fixtures below
 * are the WIRE shapes: `university_hostels` and `mess_bills` rows, unmapped,
 * exactly as boarding-hostels.service and listMessBills return them.
 */
const wire = vi.hoisted(() => ({
  hostels: [] as unknown[],
  messBills: [] as unknown[],
  hostelsError: null as Error | null,
  messBillsError: null as Error | null,
}));

vi.mock('@/hooks/useBoarding', async (importOriginal) => {
  const mod = await importOriginal() as Record<string, unknown>;
  const mocked: Record<string, unknown> = {};
  const shell = (data: unknown, error: Error | null = null) => ({
    data, isLoading: false, error, mutate: vi.fn(), mutateAsync: vi.fn(),
    isPending: false, refetch: vi.fn(), isSuccess: true, isError: false, status: 'success',
  });
  for (const [key, val] of Object.entries(mod)) {
    if (typeof val === 'function' && key.startsWith('use')) {
      mocked[key] =
        key === 'useUniversityHostels'
          ? () => shell(wire.hostels, wire.hostelsError)
          : key === 'useMessBills'
            ? () => shell(wire.messBills, wire.messBillsError)
            : () => shell([]);
    } else {
      mocked[key] = val;
    }
  }
  return mocked;
});

vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ currency: { code: 'NGN' } }),
}));

vi.mock('@/lib/fee-currency', () => ({
  formatStoredFeeMoney: (v: unknown, c: unknown) => `${c} ${v}`,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

import { TertiaryHostelTab } from '@/components/admin/boarding/TertiaryHostelTab';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

beforeEach(() => {
  wire.hostels = [];
  wire.messBills = [];
  wire.hostelsError = null;
  wire.messBillsError = null;
});

describe('TertiaryHostelTab', () => {
  it('renders TertiaryHostelTab without crashing', () => {
    const { container } = wrap(<TertiaryHostelTab />);
    expect(container).toBeTruthy();
  });

  it('renders a read failure instead of fabricated zero hostel statistics', () => {
    wire.messBillsError = new Error('mess bills unavailable');
    wrap(<TertiaryHostelTab />);
    expect(screen.getByText('Hostel records unavailable')).toBeInTheDocument();
    expect(screen.queryByText('Unpaid Mess Bills')).toBeNull();
  });

  // R75 #5: no create-hostel / generate-bills mutation exists, so the actions
  // must be honestly disabled with a "coming soon" affordance, not dead no-ops.
  it('Add Hostel button is disabled with a coming-soon affordance', () => {
    const { getByLabelText } = wrap(<TertiaryHostelTab />);
    const btn = getByLabelText('Add Hostel (coming soon)');
    expect(btn).toHaveAttribute('disabled');
    expect(btn).toHaveAttribute('title', 'Hostel creation coming soon');
  });

  it('Generate Bills button is disabled with a coming-soon affordance', () => {
    const { getByLabelText } = wrap(<TertiaryHostelTab />);
    const btn = getByLabelText('Generate Bills (coming soon)');
    expect(btn).toHaveAttribute('disabled');
    expect(btn).toHaveAttribute('title', 'Mess bill generation coming soon');
  });

  /**
   * `mess_bills` has `billing_period_start` (@db.Date), `total_amount`
   * (@db.Decimal(10,2) — a STRING on the wire) and `payment_status`. It has no
   * `amount` and no `month` column, so `bill.amount.toLocaleString()` threw for
   * any tenant with a bill, taking the whole tab down.
   */
  it('REGRESSION: renders a mess-bill row from the real wire columns', () => {
    wire.messBills = [
      {
        id: 'mb-1',
        tenant_id: 't1',
        hostel_allocation_id: 'ha-1',
        billing_period_start: '2026-03-01',
        billing_period_end: '2026-03-31',
        total_amount: '18500.00',
        amount_paid: '0.00',
        payment_status: 'pending',
        hostel_allocations: {
          student_program_enrollments: {
            students: { id: 's1', first_name: 'Ada', last_name: 'Obi', admission_number: 'ADM-9' },
          },
        },
      },
    ];
    const { getByText, queryByText } = wrap(<TertiaryHostelTab />);
    expect(getByText('Mar 2026')).toBeTruthy();
    expect(getByText('NGN 18500.00')).toBeTruthy();
    // The literal that stood in for every student.
    expect(queryByText('Student Name')).toBeNull();
    expect(getByText('Ada Obi (ADM-9)')).toBeTruthy();
  });

  /**
   * `university_hostels` sends hostel_name / hostel_type / total_capacity /
   * fee_per_semester / is_active. The declared type said
   * `{ name, type, capacity, occupied }`, so the compiler flagged the CORRECT
   * JSX and nothing flagged the mismatch.
   */
  it('REGRESSION: renders a hostel row from the real wire columns', () => {
    wire.hostels = [
      {
        id: 'h-1',
        tenant_id: 't1',
        hostel_name: 'Nyayo Hall',
        hostel_type: 'male',
        total_capacity: 240,
        fee_per_semester: '32000.00',
        is_active: true,
      },
    ];
    const { getByText } = wrap(<TertiaryHostelTab />);
    expect(getByText('Nyayo Hall')).toBeTruthy();
    expect(getByText('240')).toBeTruthy();
    // A Decimal string must not be printed raw by toLocaleString().
    expect(getByText('NGN 32000.00')).toBeTruthy();
  });
});

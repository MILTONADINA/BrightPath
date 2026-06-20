import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'owner' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1' }),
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

const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => (
  <QueryClientProvider client={makeQC()}>
    <MemoryRouter>{ui}</MemoryRouter>
  </QueryClientProvider>
);

describe('UsageOverageManager', () => {
  it('renders without crashing', () => {
    render(wrap(<UsageOverageManager />));
    expect(screen.getByTestId('card')).toBeTruthy();
  });

  it('shows Usage Overage Management title', () => {
    render(wrap(<UsageOverageManager />));
    expect(screen.getByText('Usage Overage Management')).toBeTruthy();
  });

  it('shows Monitor and bill description', () => {
    render(wrap(<UsageOverageManager />));
    expect(screen.getByText(/Monitor and bill/i)).toBeTruthy();
  });

  it('shows Students section', () => {
    render(wrap(<UsageOverageManager />));
    expect(screen.getByText('Students')).toBeTruthy();
  });

  it('shows Storage section', () => {
    render(wrap(<UsageOverageManager />));
    expect(screen.getByText('Storage')).toBeTruthy();
  });

  it('shows usage within plan limits message when no overage', () => {
    render(wrap(<UsageOverageManager />));
    expect(screen.getByText(/Usage within plan limits/i)).toBeTruthy();
  });

  it('shows no overage charges message when within limits', () => {
    render(wrap(<UsageOverageManager />));
    expect(screen.getByText(/No overage charges/i)).toBeTruthy();
  });

  it('does not show alert when usage is within limits', () => {
    render(wrap(<UsageOverageManager />));
    expect(screen.queryByTestId('alert')).toBeNull();
  });

  it('does not show Generate Overage Invoice button when no overage', () => {
    render(wrap(<UsageOverageManager />));
    expect(screen.queryByText(/Generate Overage Invoice/i)).toBeNull();
  });

  it('shows allowed usage display for students', () => {
    const { container } = render(wrap(<UsageOverageManager />));
    expect(container.textContent).toMatch(/allowed/);
  });

  it('shows storage GB display', () => {
    render(wrap(<UsageOverageManager />));
    expect(screen.getByText(/GB/)).toBeTruthy();
  });

  describe('overage billing (money invariant)', () => {
    // Usage exceeds the plan limits (max_students 100, max_storage_gb 10):
    // 130 students -> 30 over; 12.5 GB -> 2.5 over.
    const setOverageScenario = () => {
      (fetchLatestUsageSnapshot as ReturnType<typeof vi.fn>).mockResolvedValue({
        student_count: 130,
        storage_gb: 12.5,
      });
      (fetchActivePlanInstance as ReturnType<typeof vi.fn>).mockResolvedValue({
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
      });
    };

    it('the displayed total equals the sum of generateOverageInvoice item amounts', async () => {
      setOverageScenario();
      render(wrap(<UsageOverageManager />));

      // 30 students * 50 = 1,500 ; 2.5 GB * 100 = 250 ; total = 1,750
      const totalLabel = await screen.findByText('Total Overage Charges');
      expect(totalLabel).toBeTruthy();
      expect(await screen.findByText('KES 1,750')).toBeTruthy();

      fireEvent.click(screen.getByText(/Generate Overage Invoice/i));

      await waitFor(() => {
        expect(generateOverageInvoice as ReturnType<typeof vi.fn>).toHaveBeenCalled();
      });

      const call = (generateOverageInvoice as ReturnType<typeof vi.fn>).mock.calls[0][0];
      const sumOfAmounts = call.items.reduce(
        (s: number, it: { amount: number }) => s + it.amount,
        0,
      );
      // The exact money invariant: invoice total == displayed total (1,750 KES).
      expect(sumOfAmounts).toBe(1750);

      // Each line's amount must equal quantity * unit_price (self-consistent).
      for (const item of call.items) {
        expect(item.amount).toBeCloseTo(item.quantity * item.unit_price, 5);
      }

      // Canonical unit prices used (KES 50 / student, KES 100 / GB).
      const studentLine = call.items.find((it: { description: string }) =>
        /Student Overage/.test(it.description),
      );
      const storageLine = call.items.find((it: { description: string }) =>
        /Storage Overage/.test(it.description),
      );
      expect(studentLine).toMatchObject({ quantity: 30, unit_price: 50, amount: 1500 });
      expect(storageLine).toMatchObject({ quantity: 2.5, unit_price: 100, amount: 250 });
    });
  });
});

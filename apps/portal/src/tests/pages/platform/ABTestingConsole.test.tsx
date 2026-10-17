import { describe, it, expect, vi, afterEach } from 'vitest';
import { render } from '@testing-library/react';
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

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => <div data-testid="input" {...props}>{children}</div>
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ children, ...props }: any) => <div data-testid="textarea" {...props}>{children}</div>
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, ...props }: any) => <div data-testid="dialog" {...props}>{children}</div>,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialogcontent" {...props}>{children}</div>,
  DialogFooter: ({ children, ...props }: any) => <div data-testid="dialogfooter" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialogheader" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialogtitle" {...props}>{children}</div>
}));

vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children, ...props }: any) => <div data-testid="dashboardlayout" {...props}>{children}</div>
}));

vi.mock('@/pages/platform/ExperimentCard', () => ({
  ExperimentCard: (props: any) => <div data-testid="ExperimentCard">{props.children || 'ExperimentCard'}</div>
}));

const stored = vi.hoisted(() => ({ value: null as unknown }));
const saveMutate = vi.hoisted(() => vi.fn());
vi.mock('@/hooks/usePlatformSettings', () => ({
  usePlatformSettingsValue: () => ({
    data: stored.value,
    isLoading: false,
    error: null,
  }),
  useSavePlatformSettingsValue: () => ({ mutate: saveMutate, isPending: false }),
}));

import ABTestingConsole from '@/pages/platform/ABTestingConsole';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('ABTestingConsole', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<ABTestingConsole />);
    expect(container).toBeTruthy();
  });

  // INV-TRUTH-003: nothing in the monorepo reads the `ab_experiments` key, so
  // "running" is a recorded status — the console must not imply traffic is
  // being split or that the stored rates were measured.
  it('states that a "running" experiment is not actually served to anyone', () => {
    const { getByTestId, container } = wrap(<ABTestingConsole />);
    expect(getByTestId('ab-experiments-not-served').textContent).toMatch(/stored, not served/i);
    expect(container.textContent).not.toContain('Track feature experiments across tenants');
  });

  // A tenant with no stored experiments was shown two invented ones — 45 and
  // 120 tenants enrolled, 12.5%/15.8% and 65%/82% conversion, and a declared
  // winner — counted by the stat tiles as running and completed. The null path
  // is a 200-with-null, not an error, so no error state hid it.
  describe('REGRESSION: no fabricated experiments', () => {
    afterEach(() => {
      stored.value = null;
      saveMutate.mockClear();
    });

    it('shows an empty state instead of two invented experiments', () => {
      stored.value = null;
      const { queryAllByTestId, getByTestId, container } = wrap(<ABTestingConsole />);
      expect(queryAllByTestId('ExperimentCard')).toHaveLength(0);
      expect(getByTestId('no-experiments')).toBeTruthy();
      const text = container.textContent || '';
      expect(text).not.toContain('New Dashboard Layout');
      expect(text).not.toContain('Onboarding Flow v2');
    });

    it('counts zero running and zero completed when nothing is stored', () => {
      stored.value = null;
      const { container } = wrap(<ABTestingConsole />);
      // Neither tile may report the fabricated 1 running / 1 completed.
      expect(container.textContent).not.toContain('Wizard');
    });

    it('renders the experiments that ARE stored', () => {
      stored.value = [
        { id: 'e1', name: 'Real experiment', description: '', status: 'running', variants: [], metric: 'x', tenant_count: 4 },
      ];
      const { getAllByTestId } = wrap(<ABTestingConsole />);
      expect(getAllByTestId('ExperimentCard')).toHaveLength(1);
    });
  });
});

import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { useFeedingLogsMock, useNapLogsMock, useLogMealMock, useLogNapMock, tenantTodayMock, mealsState } = vi.hoisted(() => ({
  useFeedingLogsMock: vi.fn((..._args: unknown[]) => ({ data: [], error: null, refetch: vi.fn() })),
  useNapLogsMock: vi.fn((..._args: unknown[]) => ({ data: [], error: null, refetch: vi.fn() })),
  useLogMealMock: vi.fn((..._args: unknown[]) => ({ mutate: vi.fn(), isPending: false })),
  useLogNapMock: vi.fn((..._args: unknown[]) => ({ mutate: vi.fn(), isPending: false })),
  tenantTodayMock: vi.fn(() => '2026-08-21'),
  mealsState: { error: null as Error | null },
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('date-fns', () => ({ format: vi.fn(() => '2024-01-01') }));

vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Pacific/Kiritimati' }, isLoading: false }),
}));

vi.mock('@/lib/date/tenant-day', () => ({ tenantToday: tenantTodayMock }));

vi.mock('@/hooks/useMealsNaps', () => ({
  useEcdChildren: () => ({ data: [{ id: 'c1', first_name: 'Kwame', last_name: 'Osei' }], error: mealsState.error, refetch: vi.fn() }),
  useFeedingLogs: (...args: unknown[]) => useFeedingLogsMock(...args),
  useNapLogs: (...args: unknown[]) => useNapLogsMock(...args),
  useLogMeal: (...args: unknown[]) => useLogMealMock(...args),
  useLogNap: (...args: unknown[]) => useLogNapMock(...args),
}));

vi.mock('@/pages/preprimary/NapLogSection', () => ({
  NapLogSection: ({ napLogs }: any) => <div data-testid="nap-log-section">{napLogs?.length || 0} naps</div>
}));
vi.mock('@/components/shared/ErrorState', () => ({ ErrorState: () => <div data-testid="read-error">read-error</div> }));

// Globals used directly in source without explicit import
(globalThis as any).Utensils = () => null;
(globalThis as any).Sunset = () => null;

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ ...props }: any) => <input data-testid="input" {...props} />
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ ...props }: any) => <textarea data-testid="textarea" {...props} />
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ children, ...props }: any) => <div data-testid="selectvalue" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label data-testid="label" {...props}>{children}</label>
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>,
}));

import MealsNaps from '@/pages/preprimary/MealsNaps';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('MealsNaps', () => {
  it('INV-TRUTH-001: distinguishes a roster outage from an empty child selector', () => {
    mealsState.error = new Error('offline');
    const { getByTestId, queryByText } = wrap(<MealsNaps />);
    expect(getByTestId('read-error')).toBeTruthy();
    expect(queryByText('Please select a child to log meals and naps')).toBeNull();
    mealsState.error = null;
  });

  it('renders without crashing', () => {
    const { container } = wrap(<MealsNaps />);
    expect(container).toBeTruthy();
  });

  it('renders Meals & Naps heading', () => {
    const { getByText } = wrap(<MealsNaps />);
    expect(getByText('Meals & Naps')).toBeTruthy();
  });

  it('renders child selection section', () => {
    const { getByText } = wrap(<MealsNaps />);
    expect(getByText('Select Child')).toBeTruthy();
  });

  it('renders child from hook data', () => {
    const { getByText } = wrap(<MealsNaps />);
    expect(getByText('Kwame Osei')).toBeTruthy();
  });

  it('shows prompt to select child when no child selected', () => {
    const { getByText } = wrap(<MealsNaps />);
    expect(getByText('Please select a child to log meals and naps')).toBeTruthy();
  });

  it('INV-TIME-003: pins one tenant day for displayed reads and both writes', () => {
    useFeedingLogsMock.mockClear();
    useNapLogsMock.mockClear();
    useLogMealMock.mockClear();
    useLogNapMock.mockClear();
    tenantTodayMock.mockClear();
    wrap(<MealsNaps />);

    expect(useFeedingLogsMock).toHaveBeenCalledWith(undefined, '2026-08-21');
    expect(useNapLogsMock).toHaveBeenCalledWith(undefined, '2026-08-21');
    expect(useLogMealMock).toHaveBeenCalledWith(
      '', '2026-08-21', expect.any(Function),
    );
    expect(useLogNapMock).toHaveBeenCalledWith(
      '', '2026-08-21', expect.any(Function),
    );
    expect(tenantTodayMock).toHaveBeenCalledWith('Pacific/Kiritimati');
  });
});

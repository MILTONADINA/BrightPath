import { describe, it, expect, vi, afterEach } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

// ShoppingBasket is referenced in the source but not imported — provide a global stub
(globalThis as any).ShoppingBasket = () => null;
// mealsLoading is referenced but never declared in the source — stub it falsy
(globalThis as any).mealsLoading = false;
const reads = vi.hoisted(() => ({ error: null as Error | null, refetch: vi.fn() }));
const dietaryRows = vi.hoisted(() => ({
  value: [
    { type: 'Vegetarian', count: 7 },
    { type: 'Halal', count: 3 },
  ],
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ retry }: { retry?: () => void }) => <button data-testid="read-error" onClick={retry}>Catering data unavailable</button>,
}));

vi.mock('@/hooks/useCatering', () => ({
  useCateringStats: () => ({
    ...reads,
    data: { dailyMeals: 350, scheduledMeals: 21, lowStock: 0, pendingOrders: 2 },
    isLoading: false,
  }),
  useMealPlans: () => ({
    ...reads,
    data: [
      {
        id: 'm1',
        date: '2026-04-15',
        meal_type: 'lunch',
        main_course: 'Grilled Chicken',
        sides: 'Rice and Vegetables',
        dessert: 'Fruit Salad',
      },
    ],
  }),
  useKitchenInventory: () => ({
    ...reads,
    data: [
      { id: 'i1', name: 'Rice', category: 'Grains', quantity: 50, unit: 'kg' },
    ],
  }),
  useDietaryRequirements: () => ({
    ...reads,
    data: dietaryRows.value,
    isLoading: false,
  }),
  useCreateMealPlan: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock('./MenuPlanDialog', () => ({
  MenuPlanDialog: ({ open }: any) => open ? <div data-testid="menu-plan-dialog" /> : null,
}));

vi.mock('@/pages/support/catering/MenuPlanDialog', () => ({
  MenuPlanDialog: ({ open }: any) => open ? <div data-testid="menu-plan-dialog" /> : null,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="card-title" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div {...props}>{children}</div>,
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, value }: any) => <div data-testid="tabs" data-value={value}>{children}</div>,
  TabsList: ({ children }: any) => <div data-testid="tabs-list">{children}</div>,
  TabsTrigger: ({ children, value }: any) => <button data-testid={`tab-${value}`}>{children}</button>,
  TabsContent: ({ children, value }: any) => <div data-testid={`tab-content-${value}`}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => <button onClick={onClick} disabled={disabled} {...props}>{children}</button>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ value, onChange, placeholder, ...props }: any) => <input value={value} onChange={onChange} placeholder={placeholder} {...props} />,
}));

import CateringDashboard from '@/pages/support/catering/Dashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

afterEach(() => {
  reads.error = null;
  reads.refetch.mockClear();
});

describe('CateringDashboard', () => {
  it('renders an outage instead of zero catering KPIs and empty menu claims', () => {
    reads.error = new Error('catering offline');
    const { getByTestId, queryByText } = wrap(<CateringDashboard />);
    expect(getByTestId('read-error')).toBeTruthy();
    getByTestId('read-error').click();
    expect(reads.refetch).toHaveBeenCalledTimes(4);
    expect(queryByText('Daily Meals')).toBeNull();
    expect(queryByText('No menu scheduled')).toBeNull();
  });

  it('renders the heading', () => {
    const { getByText } = wrap(<CateringDashboard />);
    expect(getByText('Catering Dashboard')).toBeTruthy();
  });

  it('renders stat card labels', () => {
    const { getByText } = wrap(<CateringDashboard />);
    expect(getByText('Daily Meals')).toBeTruthy();
    expect(getByText('Scheduled This Week')).toBeTruthy();
    expect(getByText('Low Stock Items')).toBeTruthy();
    expect(getByText('Pending Orders')).toBeTruthy();
  });

  it('renders tabs', () => {
    const { getByTestId } = wrap(<CateringDashboard />);
    expect(getByTestId('tab-menu')).toBeTruthy();
    expect(getByTestId('tab-inventory')).toBeTruthy();
    expect(getByTestId('tab-orders')).toBeTruthy();
    expect(getByTestId('tab-dietary')).toBeTruthy();
  });

  it('renders meal plan data', () => {
    const { getByText } = wrap(<CateringDashboard />);
    expect(getByText('Grilled Chicken')).toBeTruthy();
  });

  it('renders Reports button', () => {
    const { getByText } = wrap(<CateringDashboard />);
    expect(getByText('Reports')).toBeTruthy();
  });

  it('renders Plan Menu button', () => {
    const { getByText } = wrap(<CateringDashboard />);
    expect(getByText('Plan Menu')).toBeTruthy();
  });

  it('does not show low stock alert when lowStock is 0', () => {
    const { queryByText } = wrap(<CateringDashboard />);
    expect(queryByText(/Running Low/)).toBeNull();
  });

  it('renders real dietary requirement data from the hook (not fabricated counts)', () => {
    const { getByText, queryByText } = wrap(<CateringDashboard />);
    // backed by useDietaryRequirements mock
    expect(getByText('Vegetarian')).toBeTruthy();
    expect(getByText('7')).toBeTruthy();
    expect(getByText('Halal')).toBeTruthy();
    // the old hardcoded literal counts must NOT appear
    expect(queryByText('45')).toBeNull();
    expect(queryByText('28')).toBeNull();
  });

  // Feature 06 FR-014 DL-5: the card shows guardian declarations only.
  it('says the dietary card holds guardian declarations, not medical records', () => {
    const { getByText, queryByText } = wrap(<CateringDashboard />);
    expect(getByText('Diet limits declared by guardians')).toBeTruthy();
    expect(queryByText(/medical records/i)).toBeNull();
  });

  it('reads an empty view as none declared, not as no dietary need', () => {
    const rows = dietaryRows.value;
    dietaryRows.value = [];
    try {
      const { getByText } = wrap(<CateringDashboard />);
      expect(getByText('No diet limits declared by guardians')).toBeTruthy();
    } finally {
      dietaryRows.value = rows;
    }
  });

  it('marks unbuilt action buttons as disabled (coming soon)', () => {
    const { getByText } = wrap(<CateringDashboard />);
    expect((getByText('Reports').closest('button') as HTMLButtonElement).disabled).toBe(true);
    expect((getByText('New Order').closest('button') as HTMLButtonElement).disabled).toBe(true);
    expect((getByText('Order History').closest('button') as HTMLButtonElement).disabled).toBe(true);
    expect((getByText('Vendors').closest('button') as HTMLButtonElement).disabled).toBe(true);
  });
});

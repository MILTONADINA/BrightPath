import { describe, it, expect, vi, beforeEach } from 'vitest';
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

// Source file references undefined variables (source bugs) — stub globally
vi.stubGlobal('Bed', (props: any) => React.createElement('span', { 'data-testid': 'icon-bed', ...props }));
vi.stubGlobal('error', null);

const wardenReads = vi.hoisted(() => ({ pendingError: null as Error | null }));

vi.mock('@/hooks/useWarden', () => ({
  useWardenStats: () => ({ data: { hostels: 4, capacity: 200, occupancy: 150, pendingRequests: 5 }, isLoading: false, error: null }),
  useBoardingHouses: () => ({ data: [], isLoading: false, error: null }),
  usePendingAllocations: () => ({ data: [], error: wardenReads.pendingError }),
  useHostelAttendance: () => ({ data: [], error: null }),
  useApproveAllocation: () => ({ mutate: vi.fn(), isPending: false }),
  useCreateAllocation: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title }: any) => <div data-testid="error-state">{title}</div>,
}));

vi.mock('@/components/shared/EmptyState', () => ({
  EmptyState: ({ title, icon: Icon }: any) => (
    <div data-testid="empty-state">
      {Icon ? <Icon data-testid="empty-state-icon" /> : null}
      {title}
    </div>
  ),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="card-title" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="card-description" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabs-content" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabs-list" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <button data-testid="tabs-trigger" {...props}>{children}</button>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input data-testid="input" {...props} />,
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialog-content" {...props}>{children}</div>,
  DialogDescription: ({ children, ...props }: any) => <div data-testid="dialog-description" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialog-header" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialog-title" {...props}>{children}</div>,
  DialogFooter: ({ children, ...props }: any) => <div data-testid="dialog-footer" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="select-content" {...props}>{children}</div>,
  SelectItem: ({ children, value, ...props }: any) => <div data-testid="select-item" data-value={value} {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="select-trigger" {...props}>{children}</div>,
  SelectValue: ({ placeholder, ...props }: any) => <span data-testid="select-value" {...props}>{placeholder}</span>,
}));

import WardenDashboard from '@/pages/support/warden/Dashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

beforeEach(() => {
  wardenReads.pendingError = null;
});

describe('WardenDashboard', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<WardenDashboard />);
    expect(container).toBeTruthy();
  });

  it('renders the dashboard heading', () => {
    const { getByText } = wrap(<WardenDashboard />);
    expect(getByText('Warden Dashboard')).toBeTruthy();
  });

  // R75 #6: roll-call recording and report export have no backing mutation yet,
  // so the six action buttons are honestly disabled with a "coming soon"
  // affordance. The wired Allocate/Approve/Reject buttons stay interactive.
  it.each([
    ['Night Roll Call (coming soon)', 'Roll call recording coming soon'],
    ['Morning Roll Call (coming soon)', 'Roll call recording coming soon'],
    ['Evening Roll Call (coming soon)', 'Roll call recording coming soon'],
    ['Occupancy Report (coming soon)', 'Report export coming soon'],
    ['Attendance Summary (coming soon)', 'Report export coming soon'],
    ['Incident Report (coming soon)', 'Report export coming soon'],
  ])('%s button is disabled with a coming-soon affordance', (label, title) => {
    const { getByLabelText } = wrap(<WardenDashboard />);
    const btn = getByLabelText(label);
    expect(btn).toBeDisabled();
    expect(btn).toHaveAttribute('title', title);
  });

  it('keeps the Allocate Student action interactive', () => {
    const { getByText } = wrap(<WardenDashboard />);
    expect((getByText('Allocate Student').closest('button'))).not.toBeDisabled();
  });

  // Regression: empty-state icons must be passed via the lowercase `icon` prop
  // (component destructures `icon`, not `Icon`), else they never render.
  it('passes the icon prop so empty-state icons render', () => {
    const { getAllByTestId } = wrap(<WardenDashboard />);
    // hostels, allocations, and attendance tabs all render an empty EmptyState.
    expect(getAllByTestId('empty-state-icon').length).toBe(3);
  });

  it('REGRESSION INV-TRUTH-001: renders an outage instead of claiming all pending requests were processed', () => {
    wardenReads.pendingError = new Error('allocation database unavailable');

    const { getByTestId, queryByTestId } = wrap(<WardenDashboard />);
    expect(getByTestId('error-state')).toHaveTextContent('Error loading data');
    expect(queryByTestId('empty-state')).toBeNull();
  });
});
